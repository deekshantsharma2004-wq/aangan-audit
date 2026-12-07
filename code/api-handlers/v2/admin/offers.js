// GET  /api/v2/admin/offers — points liability, per-order caps, ROLLING-5 monitor, pause switches
// POST /api/v2/admin/offers {key, paused, reason} — flip a pause switch (named actor, audited)
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  try {
    const admin = await auth.authenticate(req);
    if (req.method === 'GET') { send(res, 200, await adminOps.offersOverview()); return; }
    if (req.method === 'POST') { send(res, 200, await adminOps.setPauseSwitch(admin, req.body || {})); return; }
    send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } });
  } catch (e) { fail(res, e); }
};
