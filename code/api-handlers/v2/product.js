// GET /api/v2/product/:slug (local adapter passes ?slug=) — one product, current images only.
const { query } = require('../../lib/db');
const { send, fail, money } = require('../../lib/http');
// Non-visual perf fix (2026-12-02): intrinsic image dimensions for
// width/height attributes (see catalog.js note).
const IMG_DIMS = require('../../lib/img-dims.json');
const dimsOf = (file) => IMG_DIMS[file] || null;

module.exports = async (req, res) => {
  if (req.method !== 'GET') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const slug = (req.query && (req.query.slug)) || '';
    const r = await query(
      `SELECT p.*, c.slug AS category_slug, c.name AS category, c.name_hi AS category_hi FROM products p
         LEFT JOIN categories c ON c.id = p.category_id
        WHERE p.slug = $1 AND p.publication_status = 'published'`, [slug]);
    const p = r.rows[0];
    if (!p) { send(res, 404, { error: { code: 'NOT_FOUND', message: 'Product not found.' } }); return; }
    const imgs = (await query("SELECT slot, label, file_ref, render_label FROM product_images WHERE product_id = $1 AND is_current = true AND officer_status = 'approved' ORDER BY sort_order, created_at", [p.id])).rows;
    const images = imgs.map(im => { const d = dimsOf(im.file_ref); return { slot: im.slot, label: im.label || '', file: im.file_ref, renderLabel: im.render_label, ...(d ? { width: d[0], height: d[1] } : {}) }; });
    const modelKey = (p.model_id + (p.variant || '')).toLowerCase();
    // Listing audit 2026-12-05: the size-diagram PNG draws the first printed
    // number as width and the second as height. For the 64 products whose
    // catalogue size is unlabelled (SIZE-A*B, direction unverified) that is
    // an assumed height — banned. Those products get sizeDiagram=null and
    // the storefront draws its honest "as printed" diagram instead. The PNG
    // is served only where Height/Diameter are actually printed (24).
    const sizeLabelled = (p.size_height_cm != null && p.size_dia_cm != null);
    const sizeDiagram = sizeLabelled ? '/img/g/size-' + modelKey + '.png' : null;
    const scaleDiagram = '/img/g/scale-' + modelKey + '.png';
    send(res, 200, {
      pid: p.public_pid, slug: p.slug, name: p.creative_name, nameHi: p.name_hi,
      subtitle: p.subtitle_en, subtitleHi: p.subtitle_hi,
      price: money(p.price_paise), mrp: p.mrp_paise != null ? money(p.mrp_paise) : null,
      perSet: p.per_set, setComponents: p.set_components,
      sizePrinted: p.size_printed, sizeDisplay: p.size_display,
      sizeLabelled: (p.size_height_cm != null && p.size_dia_cm != null)
        ? { heightCm: Number(p.size_height_cm), diaCm: Number(p.size_dia_cm) } : null,
      colour: p.colour_text, colourHi: p.colour_hi, description: p.description, descriptionHi: p.description_hi,
      note: p.note_text, noteHi: p.note_hi,
      included: p.included_text, includedHi: p.included_hi, notIncluded: p.not_included_text, notIncludedHi: p.not_included_hi,
      availability: p.availability_status, setEligible: p.set_eligible_base,
      trayWarning: p.tray_warning, useLine: p.use_line, useLineHi: p.use_line_hi, kind: p.kind,
      category: p.category, categoryHi: p.category_hi, categorySlug: p.category_slug, spaces: p.spaces || [],
      images,
      sizeDiagram, scaleDiagram,
      sizeDiagramDims: dimsOf(sizeDiagram), scaleDiagramDims: dimsOf(scaleDiagram),
    });
  } catch (e) { fail(res, e); }
};
