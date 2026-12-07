// GET  /api/v2/admin/config — business_config versions + the active config body
// POST /api/v2/admin/config {config, founder_decision_ref} — creates a NEW version and
// activates it (owner only; a founder-decision reference is mandatory). The active
// version is NEVER edited in place — history is the audit trail.
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  try {
    const admin = await auth.authenticate(req);
    if (req.method === 'GET') { send(res, 200, await adminOps.listConfigVersions()); return; }
    if (req.method === 'POST') {
      const b = req.body || {};
      // Complete-edit addition (O8): one-click rollback to an older version.
      if (b.action === 'rollback') { send(res, 200, await adminOps.rollbackConfig(admin, b)); return; }
      send(res, 200, await adminOps.createConfigVersion(admin, b)); return;
    }
    send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } });
  } catch (e) { fail(res, e); }
};
