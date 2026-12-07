// POST /api/v2/admin/uploads {dataUrl} -> {ref: 'upload:<uuid>'}
// Local-era evidence store for QC photos / packing evidence. In production these
// refs become object-storage keys; qc_records keeps the same ref contract.
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { checkImageDataUrl } = require('../../../lib/imageCheck');
const { query } = require('../../../lib/db');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const admin = await auth.authenticate(req);
    auth.requireRole(admin, adminOps.ROLES.orderAction);
    const dataUrl = (req.body || {}).dataUrl || '';
    if (!/^data:image\/(png|jpeg|webp);base64,/.test(dataUrl) || dataUrl.length > 8 * 1024 * 1024) {
      send(res, 400, { error: { code: 'VALIDATION', message: 'Please upload a photo (PNG/JPG/WebP, up to ~6 MB).' } }); return;
    }
    // Complete-edit fix: verify the actual file signature (magic bytes), not
    // just the claimed MIME type in the data URL. R17 hardening: the check
    // now covers the WHOLE file — claimed type must match the bytes, the
    // file must end where its format ends, and script markers anywhere
    // inside are rejected (polyglot uploads no longer pass).
    if (!checkImageDataUrl(dataUrl).ok) {
      send(res, 400, { error: { code: 'VALIDATION', message: 'That file is not a real photo (PNG/JPG/WebP).' } }); return;
    }
    const row = (await query('INSERT INTO admin_uploads (data_url, created_by) VALUES ($1,$2) RETURNING id', [dataUrl, admin.name])).rows[0];
    send(res, 200, { ref: 'upload:' + row.id });
  } catch (e) { fail(res, e); }
};
