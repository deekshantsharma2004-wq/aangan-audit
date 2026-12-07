// POST /api/v2/auth/verify {phone, code} -> customer session token (30 days, hashed at rest).
const customerAuth = require('../../../lib/customerAuth');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try { const b = req.body || {}; send(res, 200, await customerAuth.verifyCode(b.phone, b.code, req.ip)); }
  catch (e) { fail(res, e); }
};
