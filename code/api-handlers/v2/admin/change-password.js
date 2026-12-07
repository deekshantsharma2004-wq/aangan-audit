// POST /api/v2/admin/change-password {currentPassword, newPassword}
// Signed-in admin changes their own password (R9 — was script-only).
// Current password required; other sessions revoked; audited in lib/auth.
const auth = require('../../../lib/auth');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
    const admin = await auth.authenticate(req);
    const h = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    const body = req.body || {};
    send(res, 200, await auth.changePassword(admin, body.currentPassword, body.newPassword, token));
  } catch (e) { fail(res, e); }
};
