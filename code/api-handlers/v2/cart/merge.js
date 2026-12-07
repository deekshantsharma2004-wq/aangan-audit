// POST /api/v2/cart/merge {items:[{pid,qty}]} — folds a guest (device) bag into the
// signed-in customer's server bag at sign-in. Quantities add, capped at 99.
const customerAuth = require('../../../lib/customerAuth');
const cartSvc = require('../../../lib/cart');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const cust = await customerAuth.authenticateCustomer(req);
    send(res, 200, await cartSvc.mergeCart(cust.id, (req.body || {}).items));
  } catch (e) { fail(res, e); }
};
