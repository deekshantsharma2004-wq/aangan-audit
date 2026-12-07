// POST /api/v2/admin/logout — revokes the session token.
const auth = require('../../../lib/auth');
const { send, fail } = require('../../../lib/http');
module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try { send(res, 200, await auth.logout(req)); } catch (e) { fail(res, e); }
};
