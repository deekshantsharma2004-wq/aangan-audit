// Seed — SELF-CONTAINED (2026-11-30 GitHub build). Everything comes from files in
// this repo: db/seed/price_config.json (provisional card) + db/seed/catalogue.json
// (88 products: truth-map names verified 88/88, provisional prices, Hindi fields,
// the 8 spaces, verified gallery photos).
//   business_config v1  <- price_config.json (+ LOCKED_CARD flag; SET4 cap set to 50 below per founder points rule; seed value NULL)
//   categories/products <- catalogue.json
//   inventory           <- ZERO rows for every SKU. Physical counts enter later as
//                          named 'adjustment' movements. With stock_mode='vendor'
//                          orders are fulfilled via vendor/manufacturer and are not
//                          blocked by the (still uncounted) physical stock.
const fs = require('fs');
const path = require('path');
const { getPool } = require('../../lib/db');

const priceConfig = JSON.parse(fs.readFileSync(path.join(__dirname, 'price_config.json'), 'utf8'));
const catalogue = JSON.parse(fs.readFileSync(path.join(__dirname, 'catalogue.json'), 'utf8'));
const PILOT_APPROVED = new Set(['AAN-3079', 'AAN-3090A', 'AAN-3083A']);

(async () => {
  const pool = getPool();
  const client = await pool.connect();
  try {
    // Complete-edit guard (O5/B-20): re-running seed on a LIVE shop used to
    // silently deactivate the founder's newer config versions (prices fell
    // back to v1) and overwrite product names/prices. If orders exist or a
    // config version newer than v1 is active, refuse — unless the operator
    // explicitly forces it with AANGAN_SEED_FORCE=1.
    const orderCount = (await client.query('SELECT COUNT(*)::int AS n FROM orders').catch(() => ({ rows: [{ n: 0 }] }))).rows[0].n;
    const activeCfg = (await client.query('SELECT version FROM business_config WHERE is_active = true LIMIT 1').catch(() => ({ rows: [] }))).rows[0];
    if ((orderCount > 0 || (activeCfg && activeCfg.version !== 'v1')) && process.env.AANGAN_SEED_FORCE !== '1') {
      console.error(`SEED REFUSED: this database already has ${orderCount} order(s)${activeCfg ? ' and active config ' + activeCfg.version : ''}.`);
      console.error('Re-seeding would reset prices to v1 and overwrite product data. If you REALLY mean it, run with AANGAN_SEED_FORCE=1.');
      await pool.end();
      process.exit(2);
    }
    await client.query('BEGIN');
    // ---- business_config v1 ----
    const cfg = JSON.parse(JSON.stringify(priceConfig));
    cfg.shipping_rule = 'LOCKED_CARD';
    cfg.offers_caps.set_of_4_offer_cap_rs = 50;           // founder points rule (2026-11-30): up to 50 points per order on goods >= Rs 699 — per-order offer caps aligned to that promise (fix round R6)
    cfg.seed_value_rs = null;                             // unpriced until a verified seed cost exists
    cfg.reservation_expiry_minutes = 30;
    cfg.messaging = { job_freshness_minutes: 240 };   // queued WA jobs older than this are dropped, never sent late
    // Mitti Points (founder rules): earn 10/pot, 1 pt = Rs 1, max 50 redeemed per order,
    // redeem only on orders with goods >= Rs 699, 45-day expiry, settle ONLY at admin
    // confirm (payment verification), cancel/refund reverses.
    cfg.points = { earn_per_pot: 10, earn_max_per_order: 50, redeem_max_per_order: 50,
                   settle_on: 'confirm', expire_days: 45,
                   checkin_per_day: 2, streak_bonus: 5, checkin_monthly_cap: 50, checkin_expire_days: 30,
                   liability_pause_rs: 1000 };
    cfg.referral = { referee_discount_rs: 30, min_goods_rs: 899, referrer_points: 30, max_paid_referrals: 5 };
    cfg.finder = { mid_max_rs: 650 }; // Pot Finder budget bands: low = up to single price, mid = single+1..mid_max_rs, high = above (Phase-3 F-08: was hard-coded in finder.html)
    cfg.creator_commission = { percent: 6, status: 'pending_approval' }; // accrues only; NO payout path
    await client.query('UPDATE business_config SET is_active = false');
    await client.query(
      `INSERT INTO business_config (version, config, founder_decision_ref, is_active)
       VALUES ('v1', $1, 'price_config.json (provisional card, founder order 2026-11-30)', true)
       ON CONFLICT (version) DO UPDATE SET config = EXCLUDED.config, is_active = true`,
      [JSON.stringify(cfg)]);
    for (const [code, b] of [['SET3', cfg.bundles.set_of_3], ['SET4', cfg.bundles.set_of_4], ['SET5', cfg.bundles.set_of_5]])
      await client.query('INSERT INTO bundles (code, price_paise, seed_packets) VALUES ($1,$2,$3) ON CONFLICT (code) DO UPDATE SET price_paise = EXCLUDED.price_paise, seed_packets = EXCLUDED.seed_packets',
        [code, b.price * 100, code === 'SET5' ? 1 : 0]);

    // ---- categories ----
    const catIds = {};
    const cats = [...new Map(catalogue.map(p => [p.category_slug, p])).values()];
    for (let i = 0; i < cats.length; i++) {
      const slug = cats[i].category_slug, name = cats[i].category_name, nameHi = cats[i].category_name_hi || null;
      const r = await client.query('INSERT INTO categories (slug, name, name_hi, sort_order) VALUES ($1,$2,$3,$4) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, name_hi = EXCLUDED.name_hi RETURNING id', [slug, name, nameHi, i]);
      catIds[slug] = r.rows[0].id;
    }

    // ---- products ----
    let n = 0, imgCount = 0;
    for (const p of catalogue) {
      const mrp = p.price_rs; // MRP == selling price. No fake MRP gap, ever.
      const ins = await client.query(
        `INSERT INTO products (sku, public_pid, slug, model_id, variant, creative_name, price_paise, mrp_paise,
           per_set, set_components, size_printed, size_height_cm, size_dia_cm, colour_text, description,
           included_text, not_included_text, publication_status, availability_status, image_approval,
           campaign_eligible, set_eligible_base, category_id, tray_warning, use_line, kind,
           subtitle_en, subtitle_hi, description_hi, note_text, note_hi, size_display, spaces,
           name_hi, colour_hi, included_hi, not_included_hi, use_line_hi)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'published','in_stock',$18,false,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35)
         ON CONFLICT (sku) DO UPDATE SET price_paise = EXCLUDED.price_paise, mrp_paise = EXCLUDED.mrp_paise,
           creative_name = EXCLUDED.creative_name, description = EXCLUDED.description,
           subtitle_en = EXCLUDED.subtitle_en, subtitle_hi = EXCLUDED.subtitle_hi,
           description_hi = EXCLUDED.description_hi, note_text = EXCLUDED.note_text, note_hi = EXCLUDED.note_hi,
           size_display = EXCLUDED.size_display, spaces = EXCLUDED.spaces,
           set_eligible_base = EXCLUDED.set_eligible_base,
           tray_warning = EXCLUDED.tray_warning, use_line = EXCLUDED.use_line, kind = EXCLUDED.kind,
           name_hi = EXCLUDED.name_hi, colour_hi = EXCLUDED.colour_hi, included_hi = EXCLUDED.included_hi,
           not_included_hi = EXCLUDED.not_included_hi, use_line_hi = EXCLUDED.use_line_hi RETURNING id`,
        [p.sku, p.pid, p.slug, p.model_id, p.variant || '', p.name, p.price_rs * 100, mrp * 100,
         p.per_set, p.set_components ? JSON.stringify(p.set_components) : null, p.size_printed,
         p.size_height_cm, p.size_dia_cm, p.colour, p.description, p.included,
         'Plant, soil, saucer, stand and tray are not included unless stated for this product.',
         PILOT_APPROVED.has(p.sku) ? 'approved' : 'pending_review', p.set_eligible_base, catIds[p.category_slug],
         !!p.tray_warning, p.use_line, p.kind || 'pot',
         p.subtitle_en, p.subtitle_hi, p.description_hi, p.note, p.note_hi, p.size_display,
         JSON.stringify(p.spaces || []),
         p.name_hi || null, p.colour_hi || null, p.included_hi || null,
         'पौधा, मिट्टी, तश्तरी, स्टैंड और ट्रे शामिल नहीं हैं, जब तक इस उत्पाद के लिए अलग से न कहा गया हो।',
         p.use_line_hi || null]);
      const productId = ins.rows[0].id;
      let order = 0;
      for (const im of p.images || []) {
        // These files are the verified best photos (photo cleanup 2026-11-30) -> 'approved'.
        // Any FUTURE image row defaults to 'pending_review' and stays hidden until approved.
        await client.query(
          `INSERT INTO product_images (product_id, slot, file_ref, label, sort_order, render_label, officer_status)
           VALUES ($1,$2,$3,$4,$5,true,'approved')
           ON CONFLICT (product_id, slot) WHERE is_current DO UPDATE SET file_ref = EXCLUDED.file_ref, label = EXCLUDED.label, sort_order = EXCLUDED.sort_order`,
          [productId, im.slot, im.file, im.label || '', order++]);
        imgCount++;
      }
      await client.query('INSERT INTO inventory (sku) VALUES ($1) ON CONFLICT (sku) DO NOTHING', [p.sku]);
      n++;
    }

    // ---- WhatsApp skeleton (no secrets, no real account) ----
    await client.query('INSERT INTO whatsapp_config (waba_id, phone_number_id, display_number) SELECT NULL, NULL, NULL WHERE NOT EXISTS (SELECT 1 FROM whatsapp_config)');
    const TEMPLATES = [
      ['order_confirmation', 'utility'], ['payment_instructions_prepaid', 'utility'],
      ['payment_received', 'utility'], ['order_packed_qc', 'utility'], ['order_shipped', 'utility'],
      ['out_for_delivery', 'utility'], ['delivered_care_review', 'utility'],
      ['refund_initiated', 'utility'], ['refund_completed', 'utility'],
      ['abandoned_bag_reminder', 'marketing'], ['back_in_stock', 'marketing'],
      ['alert_new_order', 'utility'], ['alert_payment_proof', 'utility'], ['alert_qc_pending', 'utility'],
      ['alert_dispatch_due', 'utility'], ['alert_low_stock', 'utility'], ['alert_dispute', 'utility'],
      ['internal_new_order', 'utility'],
    ];
    for (const [t, cat] of TEMPLATES)
      await client.query('INSERT INTO wa_templates (name, category, status) VALUES ($1,$2,$3) ON CONFLICT (name) DO UPDATE SET category = EXCLUDED.category',
        [t, cat, 'pending']);

    await client.query('COMMIT');
    console.log(`seeded: business_config v1 (provisional card 2026-11-30, SHIPPING_RULE=LOCKED_CARD, stock_mode=${cfg.stock_mode}, SET4 cap ${cfg.offers_caps.set_of_4_offer_cap_rs}, seed value NULL), ${cats.length} categories, ${n} products, ${imgCount} images, ${n} inventory rows at ZERO`);
    console.log('Inventory is ZERO by design — physical counts enter only as named adjustment movements. stock_mode=vendor: orders fulfil via vendor/manufacturer and are not blocked by uncounted stock.');
  } catch (e) { await client.query('ROLLBACK'); throw e; }
  finally { client.release(); await pool.end(); }
})().catch(e => { console.error(e); process.exit(1); });
