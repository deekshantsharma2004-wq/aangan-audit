// POST /api/v2/admin/login {email, password} — disabled unless ADMIN_ENABLED=true.
const auth = require('../../../lib/auth');
const { send, fail } = require('../../../lib/http');
module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try { send(res, 200, await auth.login((req.body || {}).email, (req.body || {}).password, req.ip)); }
  catch (e) { fail(res, e); }
};
