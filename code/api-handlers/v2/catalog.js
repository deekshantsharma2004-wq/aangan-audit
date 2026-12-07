// GET /api/v2/catalog — Published products only, from the DB.
// SKU / model IDs are NEVER in this payload (foundation §8.1).
const { query } = require('../../lib/db');
const { getConfig } = require('../../lib/config');
const adminOps = require('../../lib/adminOps');
const { send, fail, money } = require('../../lib/http');
// Non-visual perf fix (2026-12-02): intrinsic image dimensions so the
// storefront can emit width/height attributes (no layout shift, Lighthouse
// unsized-images). Generated from the repo image files; production webp
// bytes carry the same dimensions (spot-checked live).
const IMG_DIMS = require('../../lib/img-dims.json');
const dimsOf = (file) => IMG_DIMS[file] || null;

module.exports = async (req, res) => {
  if (req.method !== 'GET') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    // R19 fix (search by model number): ?q= filters server-side across the
    // public text fields AND the model number (model_id + variant), so a
    // customer holding the printed catalogue can search "3030". The model
    // number itself is still never in the response (§8.1 holds).
    const q = String((req.query && req.query.q) || '').trim().slice(0, 40);
    // Phase-3 FIX D2 (independent check): Hinglish/Roman-Hindi search words
    // match their English form too ("kaala gamla" -> black pots), word by
    // word (AND across words, OR across a word's forms). Model-number
    // search is unchanged (single digit word, no synonym). Size bands
    // (chhota/bada) live in the shop client haystack — no band data in SQL.
    const SYN = { kaala: 'black', kala: 'black', safed: 'white', laal: 'red', lal: 'red', neela: 'blue', nila: 'blue', hara: 'green', chhota: 'small', chota: 'small', bada: 'large', gamla: 'pot', gamle: 'pot', balkoni: 'balcony' };
    const escLike = s => s.replace(/[%_\\]/g, '\\$&');
    const qWords = q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
    const qParams = [];
    let qCond = '';
    if (qWords.length) {
      const wordConds = qWords.map(w => {
        const alts = SYN[w] ? [w, SYN[w]] : [w];
        const altConds = alts.map(a => {
          qParams.push('%' + escLike(a) + '%');
          const n = qParams.length;
          return `(p.creative_name ILIKE $${n} OR p.subtitle_en ILIKE $${n} OR p.colour_text ILIKE $${n} OR c.name ILIKE $${n} OR p.kind ILIKE $${n} OR p.spaces::text ILIKE $${n} OR (p.model_id || COALESCE(p.variant, '')) ILIKE $${n} OR p.model_id ILIKE $${n})`;
        });
        return '(' + altConds.join(' OR ') + ')';
      });
      qCond = ' AND ' + wordConds.join(' AND ');
    }
    const cats = (await query('SELECT slug, name, name_hi FROM categories ORDER BY sort_order')).rows;
    const prods = (await query(
      `SELECT p.public_pid AS pid, p.slug, p.creative_name AS name, p.name_hi, p.price_paise, p.mrp_paise,
              p.per_set, p.set_components, p.size_printed, p.size_display, p.colour_text AS colour, p.colour_hi, p.description,
              p.subtitle_en, p.subtitle_hi, p.description_hi, p.note_text, p.note_hi, p.spaces,
              p.included_text AS included, p.included_hi, p.not_included_text AS not_included, p.not_included_hi,
              p.availability_status, p.set_eligible_base, p.tray_warning, p.use_line, p.use_line_hi, p.kind,
              c.slug AS category_slug, c.name AS category, c.name_hi AS category_hi
         FROM products p LEFT JOIN categories c ON c.id = p.category_id
        WHERE p.publication_status = 'published'${qCond}
        ORDER BY p.public_pid`, qParams)).rows;
    const imgs = (await query(
      `SELECT pr.public_pid AS pid, pi.slot, pi.label, pi.file_ref, pi.sort_order FROM product_images pi
         JOIN products pr ON pr.id = pi.product_id
        WHERE pi.is_current = true AND pi.officer_status = 'approved'
        ORDER BY pi.sort_order, pi.created_at`)).rows;
    const byPid = {}; for (const p of prods) byPid[p.pid] = [];
    for (const im of imgs) if (byPid[im.pid]) { const d = dimsOf(im.file_ref); byPid[im.pid].push({ slot: im.slot, label: im.label || '', file: im.file_ref, ...(d ? { width: d[0], height: d[1] } : {}) }); }
    const config = await getConfig();
    // Phase-3: live Mitti Points rules ride along so every "Earn N points"
    // line on the storefront is computed from config, never hard-coded.
    // Card badges come from the announcements config (admin-written text
    // only — the system itself never invents a claim).
    const ann = adminOps.publicAnnouncements(await adminOps.getAnnouncements());
    const pts = config.points || {};
    send(res, 200, {
      pricing: {
        single: config.single_pot.regular.selling_price,
        set3: config.bundles.set_of_3.price, set4: config.bundles.set_of_4.price, set5: config.bundles.set_of_5.price,
        localShipping: config.delivery.local_delivery.shipping, indiaShipping: config.delivery.pan_india_shipped.shipping,
        finderMidMax: (config.finder && config.finder.mid_max_rs != null) ? Number(config.finder.mid_max_rs) : 650,
        points: {
          earnPerPot: Number(pts.earn_per_pot) || 10,
          earnMaxPerOrder: Number(pts.earn_max_per_order) || 50,
          redeemMaxPerOrder: Number(pts.redeem_max_per_order) || 50,
          redeemMinGoods: Number((config.offers_caps || {}).points_min_goods_to_redeem) || 699,
          // Phase-3 FIX D3: expiry days ride along too (same key orders.js
          // settlement reads) so explanatory copy never hard-codes "45".
          expireDays: Number(pts.expire_days) || 45,
          // Micro-fix (Layer 3 extra finding): check-in figures ride along
          // too (same keys lib/checkin.js reads) so checkinRule copy never
          // hard-codes 2/+5/50/30.
          checkinPerDay: Number(pts.checkin_per_day) || 2,
          streakBonus: Number(pts.streak_bonus) || 5,
          checkinMonthlyCap: Number(pts.checkin_monthly_cap) || 50,
          checkinExpireDays: Number(pts.checkin_expire_days) || 30,
          // Referral figures from config.referral (orders.js reads the
          // same keys) so share/success copy never hard-codes them.
          referralDiscountRs: Number((config.referral || {}).referee_discount_rs) || 30,
          referralMinGoods: Number((config.referral || {}).min_goods_rs) || 899,
          referralRewardPoints: Number((config.referral || {}).referrer_points) || 30,
        },
      },
      categories: cats.map(c => ({ slug: c.slug, name: c.name, nameHi: c.name_hi })),
      products: prods.map(p => ({
        pid: p.pid, slug: p.slug, name: p.name, nameHi: p.name_hi,
        subtitle: p.subtitle_en, subtitleHi: p.subtitle_hi,
        price: money(p.price_paise), mrp: p.mrp_paise != null ? money(p.mrp_paise) : null,
        perSet: p.per_set,
        // Phase-3: component count only (no internal ids) so the card's
        // "Earn N points" line matches settlement for set products.
        setCount: Array.isArray(p.set_components) ? p.set_components.length : null,
        sizePrinted: p.size_printed, sizeDisplay: p.size_display, colour: p.colour, colourHi: p.colour_hi,
        description: p.description, descriptionHi: p.description_hi,
        note: p.note_text, noteHi: p.note_hi,
        included: p.included, includedHi: p.included_hi, notIncluded: p.not_included, notIncludedHi: p.not_included_hi,
        availability: p.availability_status, setEligible: p.set_eligible_base,
        trayWarning: p.tray_warning, useLine: p.use_line, useLineHi: p.use_line_hi, kind: p.kind,
        category: p.category, categoryHi: p.category_hi, categorySlug: p.category_slug, spaces: p.spaces || [],
        badge: ann.badges[p.pid] || null,
        images: byPid[p.pid],
      })),
    });
  } catch (e) { fail(res, e); }
};
