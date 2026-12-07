// Admin auth skeleton — proper password-hash login + roles + audit log.
// NO shared PIN anywhere. The whole admin surface is disabled unless
// ADMIN_ENABLED === 'true' in env. Admin accounts are created ONLY by
// scripts/create-admin.js (operator-run, password from env) — never via chat,
// never seeded with a known password.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { query } = require('./db');
const rateLimit = require('./rateLimit');

function adminEnabled() { return process.env.ADMIN_ENABLED === 'true'; }
function tokenHash(token) { return crypto.createHash('sha256').update(token).digest('hex'); }
// Complete-edit fix (S-02): a real bcrypt hash to compare against when the
// email does not exist, so response timing cannot reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('aangan-dummy-password-for-timing', 12);

async function login(email, password, ip) {
  if (!adminEnabled()) { const e = new Error('Admin is switched off.'); e.status = 403; throw e; }
  const em = String(email || '').toLowerCase();
  // Complete-edit fix (S-01/A7): brute-force lockout — 5 failed tries per
  // email (and 20 per IP) inside 15 minutes locks further tries for 15 min.
  const rlEmail = await rateLimit.hit('admin_login:' + em, { max: 5, windowSec: 900, lockSec: 900 });
  const rlIp = await rateLimit.hit('admin_login_ip:' + (ip || 'unknown'), { max: 20, windowSec: 900, lockSec: 900 });
  if (!rlEmail.allowed || !rlIp.allowed) {
    const e = new Error('Too many failed tries. Please wait 15 minutes and try again.'); e.status = 429; throw e;
  }
  const r = await query('SELECT * FROM admin_users WHERE email = $1 AND status = $2', [em, 'active']);
  const user = r.rows[0];
  // Constant-shape failure: never reveal whether the email exists.
  const ok = bcrypt.compareSync(String(password || ''), user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) {
    await query("INSERT INTO audit_log (actor_type, actor_name, action, entity, entity_id, ip) VALUES ('admin',$1,'admin.login_failed','admin_users',$2,$3)",
      [em, em, ip || null]).catch(() => {});
    const e = new Error('Invalid email or password.'); e.status = 401; throw e;
  }
  await rateLimit.reset('admin_login:' + em);
  await rateLimit.reset('admin_login_ip:' + (ip || 'unknown'));
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 12 * 3600 * 1000);
  await query('INSERT INTO admin_sessions (token_hash, admin_id, expires_at, ip) VALUES ($1,$2,$3,$4)', [tokenHash(token), user.id, expires, ip || null]);
  await query('UPDATE admin_users SET last_login = now() WHERE id = $1', [user.id]);
  await query("INSERT INTO audit_log (actor_type, actor_id, actor_name, action, entity, entity_id, ip) VALUES ('admin',$1,$2,'admin.login','admin_users',$3,$4)",
    [user.id, user.name, String(user.id), ip || null]);
  return { token, admin: { id: user.id, name: user.name, email: user.email, role: user.role }, expires_at: expires };
}

async function authenticate(req) {
  if (!adminEnabled()) { const e = new Error('Admin is switched off.'); e.status = 403; throw e; }
  const h = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) { const e = new Error('Login required.'); e.status = 401; throw e; }
  const r = await query(
    `SELECT u.* FROM admin_sessions s JOIN admin_users u ON u.id = s.admin_id
      WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND u.status = 'active'`, [tokenHash(token)]);
  if (!r.rows.length) { const e = new Error('Session expired or invalid.'); e.status = 401; throw e; }
  return r.rows[0];
}
function requireRole(admin, roles) {
  if (roles && !roles.includes(admin.role)) { const e = new Error('Your role cannot do this.'); e.status = 403; throw e; }
}
// R9: password change from the Admin UI (was script-only). Safe shape:
// the admin must be signed in AND know the current password; the new
// password follows the same >=10 rule as scripts/create-admin.js; every
// OTHER session is revoked (this one stays signed in); the change is
// audited. There is still no email "forgot password" flow — that needs a
// mail service and stays a founder step; the operator script remains the
// recovery route for a fully locked-out owner.
async function changePassword(admin, currentPassword, newPassword, currentToken) {
  if (!adminEnabled()) { const e = new Error('Admin is switched off.'); e.status = 403; throw e; }
  const next = String(newPassword || '');
  if (next.length < 10) { const e = new Error('New password must be at least 10 characters.'); e.code = 'VALIDATION'; e.status = 400; throw e; }
  const r = await query('SELECT * FROM admin_users WHERE id = $1 AND status = $2', [admin.id, 'active']);
  const user = r.rows[0];
  if (!user || !bcrypt.compareSync(String(currentPassword || ''), user.password_hash)) {
    await query("INSERT INTO audit_log (actor_type, actor_id, actor_name, action, entity, entity_id) VALUES ('admin',$1,$2,'admin.password_change_failed','admin_users',$3)",
      [admin.id, admin.name, String(admin.id)]).catch(() => {});
    const e = new Error('Current password is wrong.'); e.status = 401; throw e;
  }
  if (bcrypt.compareSync(next, user.password_hash)) { const e = new Error('New password must be different from the current one.'); e.code = 'VALIDATION'; e.status = 400; throw e; }
  await query('UPDATE admin_users SET password_hash = $2 WHERE id = $1', [admin.id, bcrypt.hashSync(next, 12)]);
  const keepHash = currentToken ? tokenHash(currentToken) : null;
  if (keepHash) await query('UPDATE admin_sessions SET revoked_at = now() WHERE admin_id = $1 AND revoked_at IS NULL AND token_hash <> $2', [admin.id, keepHash]);
  else await query('UPDATE admin_sessions SET revoked_at = now() WHERE admin_id = $1 AND revoked_at IS NULL', [admin.id]);
  await query("INSERT INTO audit_log (actor_type, actor_id, actor_name, action, entity, entity_id) VALUES ('admin',$1,$2,'admin.password_change','admin_users',$3)",
    [admin.id, admin.name, String(admin.id)]);
  return { ok: true };
}
async function logout(req) {
  const h = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (token) await query('UPDATE admin_sessions SET revoked_at = now() WHERE token_hash = $1', [tokenHash(token)]);
  return { ok: true };
}
module.exports = { adminEnabled, login, authenticate, requireRole, logout, tokenHash, changePassword };
