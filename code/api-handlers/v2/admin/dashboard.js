// GET /api/v2/admin/dashboard — today's orders/revenue (paise-exact), pending QC,
// pending payments/dispatch, low stock, points liability vs the Rs 1,000 pause line,
// ROLLING-5 live window, pause switches. All computed from real rows.
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'GET') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const admin = await auth.authenticate(req);
    send(res, 200, { admin: { name: admin.name, role: admin.role }, ...(await adminOps.dashboard()) });
  } catch (e) { fail(res, e); }
};
