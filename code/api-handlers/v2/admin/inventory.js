// POST /api/v2/admin/inventory {action:'adjust', sku, kind: received|damaged|adjustment, qty, reason}
// POST /api/v2/admin/inventory {action:'threshold', sku, threshold}
// Stock changes ONLY as movement-ledger entries with a named actor + reason.
// There is deliberately no "edit count" path anywhere in this API.
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const admin = await auth.authenticate(req);
    const b = req.body || {};
    if (b.action === 'threshold') { send(res, 200, await adminOps.setThreshold(admin, b)); return; }
    send(res, 200, await adminOps.adjustStock(admin, b));
  } catch (e) { fail(res, e); }
};
