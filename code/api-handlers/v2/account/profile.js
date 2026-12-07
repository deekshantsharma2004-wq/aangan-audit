// POST /api/v2/account/profile {name, email, address, pincode} — updates the
// signed-in customer's own details + default address. Nothing here can touch
// another customer's record: the customer id comes from the session only.
const customerAuth = require('../../../lib/customerAuth');
const { query } = require('../../../lib/db');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const cust = await customerAuth.authenticateCustomer(req);
    const b = req.body || {};
    // Complete-edit fix (B-21): validate the email shape before storing it.
    const email = String(b.email || '').trim().slice(0, 160);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      send(res, 400, { error: { code: 'VALIDATION', message: 'Please enter a valid email address.' } }); return;
    }
    await query('UPDATE customers SET name = COALESCE(NULLIF($2,\'\'), name), email = COALESCE(NULLIF($3,\'\'), email) WHERE id = $1',
      [cust.id, String(b.name || '').slice(0, 120), email]);
    if (b.address && String(b.address).trim().length >= 10) {
      // Complete-edit fix (B-21): update the existing default address row
      // instead of inserting a new row on every save (unbounded growth).
      const addr = String(b.address).trim().slice(0, 500);
      const pin = String(b.pincode || '').replace(/\D/g, '').slice(0, 6);
      const upd = await query('UPDATE customer_addresses SET address_text = $2, pincode = $3 WHERE customer_id = $1 AND is_default = true', [cust.id, addr, pin]);
      if (!upd.rowCount) await query('INSERT INTO customer_addresses (customer_id, label, address_text, pincode, is_default) VALUES ($1,$2,$3,$4,true)',
        [cust.id, 'Home', addr, pin]);
    }
    send(res, 200, { ok: true });
  } catch (e) { fail(res, e); }
};
