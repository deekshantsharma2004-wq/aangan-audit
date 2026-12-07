// POST /api/v2/auth/request-code {phone} — sends a one-time sign-in code.
// Production delivery = WhatsApp (Meta authentication template at activation);
// the code itself is never stored, only its hash.
const customerAuth = require('../../../lib/customerAuth');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try { send(res, 200, await customerAuth.requestCode((req.body || {}).phone, req.ip)); }
  catch (e) { fail(res, e); }
};
