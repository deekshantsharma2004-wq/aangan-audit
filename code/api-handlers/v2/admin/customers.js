// GET /api/v2/admin/customers?q= — customer list with order counts + points balances
// GET /api/v2/admin/customers?id=<uuid> — detail: orders, points ledger, referrals, creator
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  try {
    const admin = await auth.authenticate(req);
    if (req.method === 'GET') {
      const q = req.query || {};
      if (q.id) { send(res, 200, await adminOps.customerDetail(q.id)); return; }
      send(res, 200, { customers: await adminOps.listCustomers(q) });
      return;
    }
    if (req.method === 'POST') {
      // Complete-edit addition (A5): manual points correction.
      const b = req.body || {};
      if (b.action === 'adjust_points') { send(res, 200, await adminOps.adjustPoints(admin, b.customerId, b)); return; }
      send(res, 400, { error: { code: 'VALIDATION', message: 'Unknown action.' } });
      return;
    }
    send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } });
  } catch (e) { fail(res, e); }
};
