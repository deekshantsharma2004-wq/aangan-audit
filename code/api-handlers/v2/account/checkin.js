// POST /api/v2/account/checkin — daily Earth Club check-in (locked rules in lib/checkin).
const customerAuth = require('../../../lib/customerAuth');
const checkinSvc = require('../../../lib/checkin');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const cust = await customerAuth.authenticateCustomer(req);
    send(res, 200, await checkinSvc.checkin(cust.id));
  } catch (e) { fail(res, e); }
};
