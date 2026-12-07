// GET /api/v2/track/:orderNumber?phone= (adapter passes ?orderNumber=&phone=)
// POST /api/v2/track {orderNumber, phone} — preferred: the phone stays out of
// URLs, logs and browser history (complete-edit fix S-03). GET kept for compat.
// Both required; returns customer-safe status only — no other customer data.
const orders = require('../../lib/orders');
const rateLimit = require('../../lib/rateLimit');
const { send, fail } = require('../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    // Complete-edit fix (S-01): tracking guesses are rate-limited per IP.
    const rl = await rateLimit.hit('track_ip:' + (req.ip || 'unknown'), { max: 60, windowSec: 3600, lockSec: 3600 });
    if (!rl.allowed) { rateLimit.tooMany(res, 3600); return; }
    const q = req.method === 'POST' ? (req.body || {}) : (req.query || {});
    const out = await orders.trackOrder(q.orderNumber || '', q.phone || '');
    if (!out) { send(res, 404, { error: { code: 'NOT_FOUND', message: 'No order found for that number and phone.' } }); return; }
    send(res, 200, out);
  } catch (e) { fail(res, e); }
};
