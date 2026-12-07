// POST /api/v2/admin/order-action {orderId, action, ...}
// action: verify_payment {providerTxnRef} | submit_qc {photoRefs[], packingEvidenceRef, passed}
//       | advance {toState, carrier, trackingRef} | close | refund {scope, amountRs, providerRef}
// Every action runs the Phase-1 order service (QC gate included) as the named admin.
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const admin = await auth.authenticate(req);
    send(res, 200, await adminOps.orderAction(admin, req.body || {}));
  } catch (e) {
    if (e.code === 'QC_GATE') { send(res, 409, { error: { code: 'QC_GATE', message: e.message } }); return; }
    fail(res, e);
  }
};
