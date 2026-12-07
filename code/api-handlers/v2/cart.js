// GET  /api/v2/cart — the signed-in customer's server-side bag.
// POST /api/v2/cart {items:[{pid,qty}]} — replaces the bag. Prices are NEVER
// stored here; the bag page prices via /api/v2/price like everyone else.
const customerAuth = require('../../lib/customerAuth');
const cartSvc = require('../../lib/cart');
const { query } = require('../../lib/db');
const { send, fail } = require('../../lib/http');

module.exports = async (req, res) => {
  try {
    const cust = await customerAuth.authenticateCustomer(req);
    if (req.method === 'GET') { send(res, 200, await cartSvc.cartView({ query }, cust.id)); return; }
    if (req.method === 'POST') { send(res, 200, await cartSvc.setCart(cust.id, (req.body || {}).items)); return; }
    send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } });
  } catch (e) { fail(res, e); }
};
