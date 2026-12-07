// POST /api/v2/auth/logout — revokes the customer session.
const customerAuth = require('../../../lib/customerAuth');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try { send(res, 200, await customerAuth.logoutCustomer(req)); }
  catch (e) { fail(res, e); }
};
