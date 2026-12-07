// GET /api/v2/admin/products?publication=&availability=&q= — full catalogue incl. internal
// fields (Admin only — SKU/model never leave through the public APIs).
// GET /api/v2/admin/products?id=<uuid> — detail + images + named-actor change log.
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  try {
    const admin = await auth.authenticate(req);
    if (req.method === 'GET') {
      const q = req.query || {};
      if (q.id) { send(res, 200, await adminOps.productDetail(q.id)); return; }
      send(res, 200, { products: await adminOps.listProducts(q) });
      return;
    }
    if (req.method === 'POST') {
      // Complete-edit additions (A1/A2/A6): per-pot price edit, product add,
      // product photo add — the owner controls that did not exist before.
      const b = req.body || {};
      if (b.action === 'create') { send(res, 200, await adminOps.createProduct(admin, b)); return; }
      if (b.action === 'price') { send(res, 200, await adminOps.updateProductPrice(admin, b.productId, b)); return; }
      if (b.action === 'image') { send(res, 200, await adminOps.addProductImage(admin, b.productId, b)); return; }
      send(res, 400, { error: { code: 'VALIDATION', message: 'Unknown action.' } });
      return;
    }
    send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } });
  } catch (e) { fail(res, e); }
};
