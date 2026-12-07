// GET /api/v2/admin/orders?order=&payment=&fulfilment=&q=&limit=&offset= — order list
// GET /api/v2/admin/orders?id=<uuid> — full detail (items, payments, refunds, QC,
// shipments, three-axis timeline, offers ledger).
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'GET') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    await auth.authenticate(req);
    const q = req.query || {};
    if (q.id) { send(res, 200, await adminOps.orderDetail(q.id)); return; }
    send(res, 200, await adminOps.listOrders(q));
  } catch (e) { fail(res, e); }
};
