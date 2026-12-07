// GET  /api/v2/admin/creators — applications + commission ledger (pending_approval only)
// POST /api/v2/admin/creators {creatorId, status} — approve / reject / suspend (named actor)
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  try {
    const admin = await auth.authenticate(req);
    if (req.method === 'GET') { send(res, 200, await adminOps.listCreators()); return; }
    if (req.method === 'POST') { send(res, 200, await adminOps.setCreatorStatus(admin, req.body || {})); return; }
    send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } });
  } catch (e) { fail(res, e); }
};
