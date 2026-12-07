// Newsletter ("Mitti letters") — POST /api/v2/newsletter {email, consent:true}
// GET  /api/v2/newsletter/unsubscribe?token=<token>  (one-click, no login)
// Consent-first: no consent flag = no row. Double-submit is idempotent.
// Sending itself stays OFF until the founder connects an email provider
// (lib/email.js, RESEND_API_KEY) — this endpoint only records consent.
const crypto = require('crypto');
const { query } = require('../../lib/db');
const rateLimit = require('../../lib/rateLimit');
const { send, fail } = require('../../lib/http');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      // Unsubscribe via token link.
      const token = String((req.query && req.query.token) || '').trim();
      if (!token) { send(res, 400, { error: { code: 'VALIDATION', message: 'Missing unsubscribe token.' } }); return; }
      const r = await query(
        'UPDATE newsletter_subscribers SET unsubscribed_at = now() WHERE unsub_token = $1 AND unsubscribed_at IS NULL RETURNING id',
        [token]);
      const done = r.rows.length > 0;
      let note;
      if (done) {
        note = 'You are unsubscribed from Mitti letters. No more emails will be sent to this address.';
      } else {
        // No row updated: either the token is bogus, or this address was
        // already unsubscribed. Say which — never claim an unsubscribe
        // that did not happen (defect D1, 2026-12-05).
        const ex = await query(
          'SELECT 1 FROM newsletter_subscribers WHERE unsub_token = $1', [token]);
        note = ex.rows.length > 0
          ? 'You are already unsubscribed from Mitti letters. No more emails will be sent to this address.'
          : 'This unsubscribe link is not valid. No change was made.';
      }
      send(res, 200, { ok: true, unsubscribed: done, note });
      return;
    }
    if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
    const rl = await rateLimit.hit('newsletter_ip:' + (req.ip || 'unknown'), { max: 10, windowSec: 3600, lockSec: 3600 });
    if (!rl.allowed) { rateLimit.tooMany(res, 3600); return; }
    const b = req.body || {};
    const email = String(b.email || '').trim().toLowerCase().slice(0, 254);
    if (!EMAIL_RE.test(email)) { send(res, 400, { error: { code: 'VALIDATION', message: 'Please enter a valid email address.' } }); return; }
    if (b.consent !== true) { send(res, 400, { error: { code: 'CONSENT', message: 'Please tick the consent box so we may email you.' } }); return; }
    const token = crypto.randomBytes(24).toString('hex');
    const r = await query(
      `INSERT INTO newsletter_subscribers (email, unsub_token, source)
       VALUES ($1, $2, 'homepage')
       ON CONFLICT (email) DO UPDATE SET unsubscribed_at = NULL, consent_at = now()
       RETURNING (xmax = 0) AS inserted`,
      [email, token]);
    send(res, 200, { ok: true, subscribed: true, already: !(r.rows[0] && r.rows[0].inserted),
      note: 'Thank you — you are on the Mitti letters list. Every email carries an unsubscribe link.' });
  } catch (e) { fail(res, e); }
};
