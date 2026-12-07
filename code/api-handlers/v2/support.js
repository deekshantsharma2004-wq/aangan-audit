// POST /api/v2/support {orderNumber, phone, category, message}
// Creates a support ticket and returns its reference number — the returns
// page promises one ("with a reference number"); this is the system behind
// that promise (complete-edit fix S4/L2). Order+phone proof matches tracking.
const crypto = require('crypto');
const { query } = require('../../lib/db');
const rateLimit = require('../../lib/rateLimit');
const { send, fail } = require('../../lib/http');

const CATEGORIES = ['damage', 'wrong', 'missing', 'defect', 'change_of_mind', 'other'];

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const rl = await rateLimit.hit('support_ip:' + (req.ip || 'unknown'), { max: 10, windowSec: 3600, lockSec: 3600 });
    if (!rl.allowed) { rateLimit.tooMany(res, 3600); return; }
    const b = req.body || {};
    const orderNumber = String(b.orderNumber || '').trim();
    const phone = String(b.phone || '').replace(/\D/g, '').slice(-10);
    const category = CATEGORIES.includes(b.category) ? b.category : 'other';
    const message = String(b.message || '').trim().slice(0, 1000);
    if (!orderNumber || !/^[6-9]\d{9}$/.test(phone)) {
      send(res, 400, { error: { code: 'VALIDATION', message: 'Please enter your order number and the mobile number used for the order.' } }); return;
    }
    const o = (await query('SELECT id, customer_id, phone_snapshot FROM orders WHERE order_number = $1', [orderNumber])).rows[0];
    if (!o || o.phone_snapshot !== phone) {
      send(res, 404, { error: { code: 'NOT_FOUND', message: 'No order found for that number and phone.' } }); return;
    }
    const ticketNumber = 'AAN-T-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
    await query(
      `INSERT INTO support_tickets (ticket_number, customer_id, order_id, category, evidence, status, sla_due)
       VALUES ($1,$2,$3,$4,$5,'open', now() + interval '48 hours')`,
      [ticketNumber, o.customer_id, o.id, category, JSON.stringify({ message })]);
    send(res, 200, {
      ok: true, ticket_number: ticketNumber,
      note: 'Shikayat darj ho gayi hai. Hum 48 ghante ke andar sampark karenge. Aapka reference number: ' + ticketNumber,
    });
  } catch (e) { fail(res, e); }
};
