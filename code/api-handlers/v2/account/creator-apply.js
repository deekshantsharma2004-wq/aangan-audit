// POST /api/v2/account/creator-apply — a signed-in customer applies to the Creator
// programme. Status starts 'applied'; approval is a named Admin decision.
// Commission (6%) stays PENDING founder financial approval — applying never
// promises payment, and the ledger has no payout path.
const crypto = require('crypto');
const customerAuth = require('../../../lib/customerAuth');
const { query } = require('../../../lib/db');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const cust = await customerAuth.authenticateCustomer(req);
    const ex = (await query('SELECT * FROM creators WHERE customer_id = $1', [cust.id])).rows[0];
    if (ex) { send(res, 200, { creator: ex, note: 'You have already applied.' }); return; }
    const code = 'CREATOR-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const row = (await query('INSERT INTO creators (customer_id, unique_code, unique_link) VALUES ($1,$2,$3) RETURNING *',
      [cust.id, code, '/shop.html?creator=' + code])).rows[0];
    send(res, 200, { creator: row, note: 'Application received. Our team reviews every application personally.' });
  } catch (e) { fail(res, e); }
};
