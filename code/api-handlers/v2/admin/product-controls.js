// POST /api/v2/admin/product-controls {productId, changes:{publication_status|availability_status|image_approval}}
// POST /api/v2/admin/product-controls {imageId, officer_status}
// The two-field Publication/Availability control + image approval. Every change is
// role-gated and written to audit_log with the named actor (visible in product detail).
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const admin = await auth.authenticate(req);
    const b = req.body || {};
    if (b.imageId) { send(res, 200, await adminOps.updateImageApproval(admin, b.imageId, b.officer_status)); return; }
    send(res, 200, await adminOps.updateProductControls(admin, b.productId, b.changes || {}));
  } catch (e) { fail(res, e); }
};
