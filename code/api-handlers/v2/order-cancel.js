// POST /api/v2/order-cancel {orderNumber, phone} — customer cancels their own
// order before admin confirm. Phone must match the order (same proof as tracking).
// After confirm this refuses: the refund path is the only way back.
const orders = require('../../lib/orders');
const rateLimit = require('../../lib/rateLimit');
const { send, fail } = require('../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    // Complete-edit fix (S-01): cancel guesses are rate-limited per IP.
    const rl = await rateLimit.hit('cancel_ip:' + (req.ip || 'unknown'), { max: 20, windowSec: 3600, lockSec: 3600 });
    if (!rl.allowed) { rateLimit.tooMany(res, 3600); return; }
    const b = req.body || {};
    const out = await orders.cancelOrderByCustomer(b.orderNumber || '', b.phone || '');
    if (!out) { send(res, 404, { error: { code: 'NOT_FOUND', message: 'No order found for that number and phone.' } }); return; }
    send(res, 200, { ok: true, cancelled: true });
  } catch (e) {
    if (e.code === 'ALREADY_CONFIRMED') { send(res, 409, { error: { code: 'ALREADY_CONFIRMED', message: e.message } }); return; }
    fail(res, e);
  }
};
