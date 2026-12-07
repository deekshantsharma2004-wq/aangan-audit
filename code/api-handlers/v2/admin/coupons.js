// GET  /api/v2/admin/coupons — list all coupons with usage counts
// POST /api/v2/admin/coupons {code, discountRs|discountPercent, ...} — create
// POST /api/v2/admin/coupons {id, ...fields} — update (code immutable)
// R19 fix: before this, coupons could only be made by direct DB insert.
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  try {
    const admin = await auth.authenticate(req);
    if (req.method === 'GET') { send(res, 200, await adminOps.listCoupons()); return; }
    if (req.method === 'POST') {
      const body = req.body || {};
      send(res, 200, body.id ? await adminOps.updateCoupon(admin, body) : await adminOps.createCoupon(admin, body));
      return;
    }
    send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } });
  } catch (e) { fail(res, e); }
};
