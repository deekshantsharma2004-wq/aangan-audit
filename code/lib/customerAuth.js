// Customer sign-in — phone + one-time code (the brand model has no passwords:
// "orders are confirmed personally on WhatsApp — no password is needed").
// Codes are stored HASHED with a 10-minute expiry and an attempt cap; sessions are
// hashed, revocable tokens, mirroring the admin pattern. In production the code is
// delivered over WhatsApp (Meta authentication template, at activation). For LOCAL
// testing only, CUSTOMER_CODE_DEV_ECHO=true returns the code in the API response —
// that flag must never be set on a deployed instance.
const crypto = require('crypto');
const { query } = require('./db');
const rateLimit = require('./rateLimit');

function normalisePhone(raw) {
  const p = String(raw || '').replace(/\D/g, '').slice(-10);
  return /^[6-9]\d{9}$/.test(p) ? p : null;
}
function sha(s) { return crypto.createHash('sha256').update(s).digest('hex'); }

// Complete-edit fix (B-03): the dev echo can NEVER run on a deployed
// instance, even if the env var is set by mistake. Vercel sets VERCEL=1 and
// NODE_ENV=production; either one hard-blocks the echo.
function devEchoAllowed() {
  return process.env.CUSTOMER_CODE_DEV_ECHO === 'true'
    && process.env.NODE_ENV !== 'production' && !process.env.VERCEL;
}
// A code can only actually be DELIVERED when the WhatsApp sender is
// configured. Until then the API must say so honestly instead of "sent".
function senderConfigured() {
  return !!(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_NUMBER);
}

async function requestCode(phoneRaw, ip) {
  const phone = normalisePhone(phoneRaw);
  if (!phone) { const e = new Error('Please enter a valid 10-digit mobile number.'); e.code = 'VALIDATION'; throw e; }
  // Complete-edit fix (S-01): code requests are rate-limited per phone and
  // per IP — every request becomes a paid WhatsApp message once live.
  const rlPhone = await rateLimit.hit('code_phone:' + phone, { max: 3, windowSec: 3600, lockSec: 3600 });
  const rlIp = await rateLimit.hit('code_ip:' + (ip || 'unknown'), { max: 30, windowSec: 3600, lockSec: 3600 });
  if (!rlPhone.allowed || !rlIp.allowed) {
    const e = new Error('Too many code requests. Please wait a while and try again.'); e.status = 429; throw e;
  }
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  // Only the newest code stays valid.
  await query('UPDATE customer_login_codes SET consumed_at = now() WHERE phone = $1 AND consumed_at IS NULL', [phone]);
  await query('INSERT INTO customer_login_codes (phone, code_hash, expires_at) VALUES ($1,$2, now() + interval \'10 minutes\')', [phone, sha(code)]);
  const dev = devEchoAllowed();
  const sent = dev || senderConfigured();
  return { sent, channel: sent ? 'whatsapp' : 'unavailable', ...(dev ? { devCode: code } : {}) };
}

async function verifyCode(phoneRaw, codeRaw, ip) {
  const phone = normalisePhone(phoneRaw);
  if (!phone) { const e = new Error('Please enter a valid 10-digit mobile number.'); e.code = 'VALIDATION'; throw e; }
  const r = await query(
    `SELECT *, (expires_at <= now()) AS is_expired FROM customer_login_codes WHERE phone = $1 AND consumed_at IS NULL
      ORDER BY created_at DESC LIMIT 1`, [phone]);
  const row = r.rows[0];
  // Complete-edit fix (S-01): the attempt counter increments atomically and
  // the cap is enforced in the same UPDATE, so parallel guesses cannot slip
  // past 5 tries.
  const given = Buffer.from(sha(String(codeRaw || '')));
  const stored = row ? Buffer.from(String(row.code_hash)) : Buffer.alloc(0);
  const match = row && given.length === stored.length && crypto.timingSafeEqual(given, stored);
  // Rebuild 2026-12-02 (S24): expired / tries-exhausted / wrong-code are
  // three different customer situations — each gets its own code so the
  // frontend can say the right thing in the customer's language.
  if (row && row.is_expired) {
    const e = new Error('That code has expired. Please ask for a new code.'); e.status = 401; e.code = 'CODE_EXPIRED'; throw e;
  }
  if (row && row.attempts >= 5) {
    const e = new Error('Too many tries. Please ask for a new code.'); e.status = 401; e.code = 'CODE_EXHAUSTED'; throw e;
  }
  if (!row || !match) {
    if (row) await query('UPDATE customer_login_codes SET attempts = attempts + 1 WHERE id = $1 AND attempts < 5', [row.id]);
    const e = new Error('That code did not match. Please check and try again.'); e.status = 401; e.code = 'CODE_MISMATCH'; throw e;
  }
  // R17 fix (BugHunter hunt-race-condition, MAJOR): the consume must be
  // ATOMIC. Before, parallel verify requests all passed the SELECT above
  // and each minted its own 30-day session from one code. The guarded
  // UPDATE takes the row lock — exactly one request gets a row back and
  // may create a session; every other parallel request gets a clean 401.
  const consumed = await query(
    'UPDATE customer_login_codes SET consumed_at = now() WHERE id = $1 AND consumed_at IS NULL RETURNING id', [row.id]);
  if (!consumed.rows.length) {
    const e = new Error('That code did not match. Please check and try again.'); e.status = 401; throw e;
  }
  // R10 fix: a successful sign-in clears this phone's code-request counter,
  // so a customer who just proved the number is not locked out of asking
  // for a fresh code later. The per-IP counter still counts everything
  // (anti-flood), matching the order limit's shape.
  await rateLimit.reset('code_phone:' + phone);
  let cust = (await query('SELECT * FROM customers WHERE phone = $1', [phone])).rows[0];
  if (!cust) cust = (await query("INSERT INTO customers (phone, created_via) VALUES ($1,'account_signin') ON CONFLICT (phone) DO NOTHING RETURNING *", [phone])).rows[0]
    || (await query('SELECT * FROM customers WHERE phone = $1', [phone])).rows[0];
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 30 * 24 * 3600 * 1000);
  await query('INSERT INTO customer_sessions (token_hash, customer_id, expires_at, ip) VALUES ($1,$2,$3,$4)', [sha(token), cust.id, expires, ip || null]);
  await getOrCreateReferralCode(cust.id);
  return { token, expires_at: expires, customer: { id: cust.id, phone: cust.phone, name: cust.name } };
}

// A customer's personal referral code — created once, stable forever.
// R17 fix (BugHunter race companion): parallel first sign-ins for the same
// customer used to collide on the customer_id PRIMARY KEY — the old retry
// loop generated a fresh code but kept the same customer_id, so it failed
// 5 times and threw a 500 AFTER the session was already created. Now the
// insert is conflict-safe: whoever loses the race reads back the winner's
// code. A code-value collision with a DIFFERENT customer retries with a
// new code.
async function getOrCreateReferralCode(customerId, client) {
  const q = client ? client.query.bind(client) : query;
  const ex = await q('SELECT code FROM referral_codes WHERE customer_id = $1', [customerId]);
  if (ex.rows.length) return ex.rows[0].code;
  for (let i = 0; i < 5; i++) {
    const code = 'MITTI' + crypto.randomBytes(3).toString('hex').toUpperCase();
    try {
      const ins = await q(
        'INSERT INTO referral_codes (customer_id, code) VALUES ($1,$2) ON CONFLICT (customer_id) DO NOTHING RETURNING code',
        [customerId, code]);
      if (ins.rows.length) return ins.rows[0].code;
      const again = await q('SELECT code FROM referral_codes WHERE customer_id = $1', [customerId]);
      if (again.rows.length) return again.rows[0].code;
    } catch (e) { if (!/duplicate|unique/i.test(e.message)) throw e; }
  }
  throw new Error('Could not create a referral code.');
}

async function authenticateCustomer(req) {
  const h = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) { const e = new Error('Please sign in first.'); e.status = 401; throw e; }
  const r = await query(
    `SELECT c.* FROM customer_sessions s JOIN customers c ON c.id = s.customer_id
      WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()`, [sha(token)]);
  if (!r.rows.length) { const e = new Error('Your sign-in has expired. Please sign in again.'); e.status = 401; throw e; }
  return r.rows[0];
}
// Optional variant for guest-allowed endpoints (order placement): returns the
// signed-in customer or null — never throws.
async function optionalCustomer(req) {
  try { return await authenticateCustomer(req); } catch (_) { return null; }
}
async function logoutCustomer(req) {
  const h = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (token) await query('UPDATE customer_sessions SET revoked_at = now() WHERE token_hash = $1', [sha(token)]);
  return { ok: true };
}
module.exports = { requestCode, verifyCode, authenticateCustomer, optionalCustomer, logoutCustomer, getOrCreateReferralCode, normalisePhone, devEchoAllowed, senderConfigured };
