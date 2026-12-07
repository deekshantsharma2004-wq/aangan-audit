// Order service — the four transactions that must never half-happen (foundation §7):
// place order (reserve + caps + ROLLING-5 + ledgers, one transaction), payment
// verification (deduct), QC-gated fulfilment transitions, refund reversal.
const crypto = require('crypto');
const { withTx, query } = require('./db');
const { getConfig } = require('./config');
const { priceCart, strictQty } = require('./pricing');
const { applyOffers } = require('./offers');
const opsState = require('./opsState');
const pointsLib = require('./points');

function orderNumber() {
  // Complete-edit fix (S-03): 6 random bytes (12 hex chars) — the old 3-byte
  // suffix made order numbers guessable from the timestamp alone.
  return 'AAN-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomBytes(6).toString('hex').toUpperCase();
}

// Complete-edit fix (B-02): testMode may ONLY come from the server env, never
// from the request body. A client-sent testMode:true used to give every
// attacker a permanently empty ROLLING-5 window.
function envTestMode(input) {
  return process.env.AANGAN_ALLOW_TEST_MODE === 'true' && !!(input && input.testMode);
}
async function history(client, orderId, axis, from, to, actor, reason) {
  await client.query('INSERT INTO order_status_history (order_id, axis, from_state, to_state, actor, reason) VALUES ($1,$2,$3,$4,$5,$6)',
    [orderId, axis, from, to, actor, reason || null]);
}
async function audit(client, actorName, action, entity, entityId, oldV, newV) {
  await client.query('INSERT INTO audit_log (actor_type, actor_name, action, entity, entity_id, old_value, new_value) VALUES ($1,$2,$3,$4,$5,$6,$7)',
    ['admin', actorName, action, entity, entityId, oldV ? JSON.stringify(oldV) : null, newV ? JSON.stringify(newV) : null]);
}

async function loadCatalog(client) {
  const r = await client.query('SELECT public_pid, sku, price_paise, per_set, set_eligible_base FROM products');
  const map = {};
  for (const row of r.rows) map[row.public_pid] = { sku: row.sku, price: row.price_paise / 100, perSet: row.per_set, eligibleBase: row.set_eligible_base };
  return map;
}

// Rolling window: last 9 completed orders in the candidate's own test_mode
// partition; with the candidate order the rolling window is 10 (config truth).
// Completed = order axis closed + payment paid/partially_refunded (fully refunded orders
// leave the window because their payment axis is 'refunded'). Partial refunds reduce
// G and O by their recorded item-level allocations.
async function rollingWindow(client, testMode) {
  const r = await client.query(`
    SELECT o.goods_paise, o.offer_value_paise,
           COALESCE(SUM((rf.item_allocation->>'goods_reduction_paise')::bigint), 0) AS g_red,
           COALESCE(SUM((rf.item_allocation->>'offer_reduction_paise')::bigint), 0) AS o_red
      FROM orders o
      LEFT JOIN refunds rf ON rf.order_id = o.id AND rf.status <> 'failed'
     WHERE o.status_order = 'closed' AND o.status_payment IN ('paid','partially_refunded') AND o.test_mode = $1
     GROUP BY o.id ORDER BY o.created_at DESC LIMIT 9`, [testMode]);
  let sumG = 0, sumO = 0;
  for (const row of r.rows) {
    sumG += (Number(row.goods_paise) - Number(row.g_red)) / 100;
    sumO += (Number(row.offer_value_paise) - Number(row.o_red)) / 100;
  }
  return { sumG, sumO, count: r.rows.length };
}

// Shared offers pipeline (proposal -> caps -> ROLLING-5). Used by placeOrder
// (inside its transaction) and by previewOffers (read-only, for the checkout
// deduction display) so the preview can never drift from the real charge.
async function computeOfferResult(client, cust, priced, offersIn, pauses, testMode, config, offersAllowed = true) {
  let proposed = { referral: 0, points: 0, coupon: 0 };
  let referralRow = null, couponRow = null;
  // Complete-edit fix (B-01): Mitti Points and referral discounts belong to a
  // signed-in customer. A guest order that merely types someone else's phone
  // number must never spend that person's points — offersAllowed is false
  // unless the request carries a valid session for THIS customer.
  if (offersIn.points && offersAllowed) {
    // Redeemable = purchase-bucket points always; check-in points only after the
    // customer's first delivered paid order (locked Earth Club rule).
    const red = await pointsLib.redeemablePoints(client, cust.id);
    proposed.points = Math.max(0, Math.min(parseInt(offersIn.points, 10) || 0, red.redeemable));
  }
  if (offersIn.couponCode) {
    // FOR UPDATE inside the order transaction serialises the usage-cap check
    // (B-13); in the read-only preview it is a harmless no-op lock.
    const cr = await client.query('SELECT * FROM coupons WHERE code = $1 AND active = true FOR UPDATE', [String(offersIn.couponCode).toUpperCase()]);
    const c = cr.rows[0];
    if (c && (!c.starts_at || c.starts_at <= new Date()) && (!c.ends_at || c.ends_at >= new Date())
        && (c.usage_cap == null || c.used_count < c.usage_cap) && priced.goods * 100 >= Number(c.min_goods_paise)) {
      couponRow = c;
      // Whole rupees only (B-13): a fractional coupon used to push a float
      // into total_paise (BIGINT) and 500 the order.
      proposed.coupon = c.discount_paise != null ? Math.floor(Number(c.discount_paise) / 100)
        : Math.floor(priced.goods * Number(c.discount_percent) / 100);
    }
  }
  if (offersIn.referralCode && !pauses.referral && offersAllowed) {
    const rr = await client.query(
      `SELECT rc.customer_id AS referrer_id FROM referral_codes rc WHERE rc.code = $1`, [String(offersIn.referralCode).toUpperCase()]);
    const ref = rr.rows[0];
    // Phase-3 fix (F-07): referral Rs amount + minimum goods come from
    // config.referral (seeded 30 / 899) — config edits now actually move them.
    const refMinGoods = (config.referral && config.referral.min_goods_rs != null) ? Number(config.referral.min_goods_rs) : 899;
    const refDiscountRs = (config.referral && config.referral.referee_discount_rs != null) ? Math.max(0, Math.floor(Number(config.referral.referee_discount_rs)) || 0) : 30;
    if (ref && ref.referrer_id !== cust.id && priced.goods >= refMinGoods) {
      // First order = no prior PAID or closed order (complete-edit fix: before,
      // a cancelled/refunded first order made the next one "first" again).
      const prior = await client.query(
        "SELECT 1 FROM orders WHERE customer_id = $1 AND (status_order = 'closed' OR status_payment IN ('paid','partially_refunded')) LIMIT 1", [cust.id]);
      // Referrer cap: at most N paid referrals earn the reward (config, default 5).
      const maxPaid = (config.referral && config.referral.max_paid_referrals) ?? (config.points && config.points.referral_max_paid) ?? 5;
      const paidRefs = (await client.query(
        `SELECT COUNT(*)::int AS n FROM referrals rf JOIN orders o ON o.id = rf.order_id
          WHERE rf.referrer_customer_id = $1 AND rf.status IN ('discount_applied','delivered','points_issued')
            AND o.status_payment IN ('paid','partially_refunded')`, [ref.referrer_id])).rows[0].n;
      if (!prior.rows.length && paidRefs < maxPaid) { proposed.referral = refDiscountRs; referralRow = { referrer_id: ref.referrer_id, code: String(offersIn.referralCode).toUpperCase() }; }
    }
  }
  const window = await rollingWindow(client, !!testMode);
  const offerResult = applyOffers({ goodsRs: priced.goods, plan: priced.plan, proposed, window, config });
  return { proposed, referralRow, couponRow, offerResult, window, sessionBlocked: !offersAllowed && !!(offersIn.points || offersIn.referralCode) };
}

// Read-only offers preview for the checkout page: exactly what placeOrder
// would apply right now (points deduction shown BEFORE the order is placed).
async function previewOffers(customerId, priced, offersIn) {
  const config = await getConfig();
  const pauses = {
    points: await opsState.getPause(null, 'points_paused'),
    seeds: await opsState.getPause(null, 'seeds_paused'),
    referral: await opsState.getPause(null, 'referral_paused'),
  };
  const cust = customerId ? (await query('SELECT * FROM customers WHERE id = $1', [customerId])).rows[0] : null;
  // Rebuild 2026-12-02 (S34): a guest may preview a COUPON (coupons are not
  // tied to an account) — points/referral stay signed-in-only via
  // offersAllowed=false, exactly as at order time.
  if (!cust) {
    const { offerResult } = await computeOfferResult({ query }, { id: null }, priced, offersIn || {}, pauses, false, config, false);
    return offerResult;
  }
  const { offerResult } = await computeOfferResult({ query }, cust, priced, offersIn || {}, pauses, false, config);
  return offerResult;
}

async function placeOrder(input) {
  const config = await getConfig();
  const testMode = envTestMode(input);
  return withTx(async (client) => {
    // Idempotency: a repeated submit returns the original order, never a duplicate.
    if (input.idempotencyKey) {
      const ex = await client.query('SELECT * FROM orders WHERE idempotency_key = $1', [input.idempotencyKey]);
      if (ex.rows.length) {
        // Complete-edit fix (B-06): a key reused with a DIFFERENT phone is not
        // a retry — refuse instead of silently returning someone else's order.
        const inPhone = String(input.phone || '').replace(/\D/g, '').slice(-10);
        if (inPhone && ex.rows[0].phone_snapshot !== inPhone)
          throw Object.assign(new Error('This order request was already used. Please refresh your bag and try again.'), { code: 'VALIDATION' });
        return { order: ex.rows[0], duplicate: true };
      }
    }
    // R20 fix (validation order): the bag is checked FIRST — an empty bag
    // used to surface the name error, which told the customer nothing about
    // the real problem. Bag shape/limits, then quantities, then identity.
    // Complete-edit fix (B-18): hard limits so one request cannot create an
    // absurd order or exhaust the function.
    if (!Array.isArray(input.items) || input.items.length === 0 || input.items.length > 50)
      throw Object.assign(new Error('Please check your bag and try again.'), { code: 'VALIDATION' });
    // R11: strict quantities (2.7 / "3abc" no longer truncate silently).
    const qtys = input.items.map(it => strictQty(it.qty));
    if (qtys.some(q => q == null))
      throw Object.assign(new Error('Please check the quantities in your bag.'), { code: 'VALIDATION' });
    const totalQty = qtys.reduce((a, q) => a + q, 0);
    if (totalQty < 1 || totalQty > 200)
      throw Object.assign(new Error('Please check the quantities in your bag.'), { code: 'VALIDATION' });
    const name = String(input.name || '').trim();
    const phone = String(input.phone || '').replace(/\D/g, '').slice(-10);
    if (name.length < 2) throw Object.assign(new Error('Please tell us your name.'), { code: 'VALIDATION' });
    if (!/^[6-9]\d{9}$/.test(phone)) throw Object.assign(new Error('Please enter a valid 10-digit mobile number.'), { code: 'VALIDATION' });
    if (input.fulfilment !== 'pickup' && String(input.address || '').trim().length < 10)
      throw Object.assign(new Error('Please enter your full delivery address.'), { code: 'VALIDATION' });

    const catalog = await loadCatalog(client);
    const priced = priceCart(input.items, input.fulfilment, input.pincode || '', catalog, config);

    // Product state + stock validation, per item
    const itemRows = [];
    for (const it of input.items) {
      const pr = await client.query('SELECT * FROM products WHERE public_pid = $1', [it.pid]);
      const p = pr.rows[0];
      if (!p || p.publication_status !== 'published' || p.availability_status !== 'in_stock')
        throw Object.assign(new Error('One item in your bag is no longer available.'), { code: 'UNAVAILABLE' });
      itemRows.push({ product: p, qty: strictQty(it.qty) });
    }

    // Customer (find or create by phone). Complete-edit fix (B-15): ON CONFLICT
    // so two simultaneous first orders for one phone cannot 500 each other.
    let cust = (await client.query('SELECT * FROM customers WHERE phone = $1', [phone])).rows[0];
    if (!cust) {
      cust = (await client.query(
        'INSERT INTO customers (phone, name, created_via) VALUES ($1,$2,$3) ON CONFLICT (phone) DO NOTHING RETURNING *',
        [phone, name, 'checkout'])).rows[0]
        || (await client.query('SELECT * FROM customers WHERE phone = $1', [phone])).rows[0];
    }
    // Complete-edit fix (B-05): lock the customer row so two parallel orders
    // from the same customer cannot both promise the same points. The second
    // transaction waits, then sees the first one's reservation.
    await client.query('SELECT id FROM customers WHERE id = $1 FOR UPDATE', [cust.id]);
    // B-01: points/referral only when the request session belongs to this customer.
    const offersAllowed = !!input.sessionCustomerId && input.sessionCustomerId === cust.id;

    // Pause switches (locked programme triggers) — read inside the transaction.
    const pauses = {
      points: await opsState.getPause(client, 'points_paused'),
      seeds: await opsState.getPause(client, 'seeds_paused'),
      referral: await opsState.getPause(client, 'referral_paused'),
    };

    // ---- Offers proposal ----
    const offersIn = input.offers || {};
    const { proposed, referralRow, couponRow, offerResult, window, sessionBlocked } = await computeOfferResult(client, cust, priced, offersIn, pauses, testMode, config, offersAllowed);
    const applied = offerResult.applied;
    const discountRs = applied.total;

    // ---- Insert order + snapshots ----
    const num = orderNumber();
    const seedPackets = pauses.seeds ? 0 : priced.seedPackets;   // seeds pause suppresses issuance, recorded honestly
    const seedStatus = seedPackets > 0 ? (config.seed_value_rs == null ? 'unpriced' : 'priced') : 'unpriced';
    // Complete-edit fix (B-06): ON CONFLICT DO NOTHING — two simultaneous
    // submits with the same key: one wins, the other cleanly returns the
    // winner's order instead of dying on the UNIQUE constraint (was a 500).
    const ordIns = await client.query(`
      INSERT INTO orders (order_number, idempotency_key, customer_id, customer_name_snapshot, phone_snapshot,
        address_snapshot, fulfilment, pincode, goods_paise, shipping_paise, discount_paise, total_paise,
        offer_value_paise, seed_packets, seed_value_status, status_order, status_payment, status_fulfilment,
        source, test_mode, config_version)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'created','pending','stock_reserved',$16,$17,$18)
      ON CONFLICT (idempotency_key) DO NOTHING RETURNING *`,
      [num, input.idempotencyKey || crypto.randomUUID(), cust.id, name, phone,
       JSON.stringify({ address: input.address || '', }), input.fulfilment, input.pincode || null,
       priced.goods * 100, priced.shipping * 100, discountRs * 100, (priced.goods - discountRs + priced.shipping) * 100,
       discountRs * 100, seedPackets, seedStatus,
       input.source || 'website', testMode, config.version]);
    if (!ordIns.rows.length) {
      const winner = (await client.query('SELECT * FROM orders WHERE idempotency_key = $1', [input.idempotencyKey])).rows[0];
      return { order: winner, duplicate: true };
    }
    const ord = ordIns.rows[0];

    // Order items with snapshots + set membership from the corrected plan
    const plan = priced.plan;
    const unitPids = [...plan.expandedEligible];
    const groups = [];
    let idx = 0;
    const take = (n) => unitPids.slice(idx, idx += n);
    for (let i = 0; i < plan.n5; i++) groups.push({ type: 'set_price_line', label: 'SET5', price: config.bundles.set_of_5.price, members: take(5) });
    for (let i = 0; i < plan.n4; i++) groups.push({ type: 'set_price_line', label: 'SET4', price: config.bundles.set_of_4.price, members: take(4) });
    for (let i = 0; i < plan.n3; i++) groups.push({ type: 'set_price_line', label: 'SET3', price: config.bundles.set_of_3.price, members: take(3) });
    const prodByPid = {}; for (const r of itemRows) prodByPid[r.product.public_pid] = r.product;
    for (const g of groups) {
      await client.query('INSERT INTO order_items (order_id, product_id, sku_snapshot, name_snapshot, qty, unit_price_paise, line_type, set_group) VALUES ($1,NULL,$2,$3,1,$4,$5,$6)',
        [ord.id, g.label, `Set of ${g.label.slice(3)} pots`, g.price * 100, 'set_price_line', g.label + '-' + num]);
      for (const pid of g.members) {
        const p = prodByPid[pid];
        await client.query('INSERT INTO order_items (order_id, product_id, sku_snapshot, name_snapshot, qty, unit_price_paise, line_type, set_group) VALUES ($1,$2,$3,$4,1,0,$5,$6)',
          [ord.id, p.id, p.sku, p.creative_name, 'set_member', g.label + '-' + num]);
      }
    }
    // remaining eligible units = add-ons (or singles when no set formed) — count per pid
    const memberCounts = {}; groups.forEach(g => g.members.forEach(m => memberCounts[m] = (memberCounts[m] || 0) + 1));
    for (const r of itemRows) {
      const p = r.product, pid = p.public_pid;
      if (catalog[pid].eligibleBase) {
        const rest = r.qty - (memberCounts[pid] || 0);
        // R8 fix (blocker 2): snapshot the pot's OWN price (admin edits
        // included) — the config base price made the bill disagree with
        // the card for every price-edited eligible design.
        if (rest > 0) await client.query('INSERT INTO order_items (order_id, product_id, sku_snapshot, name_snapshot, qty, unit_price_paise, line_type) VALUES ($1,$2,$3,$4,$5,$6,$7)',
          [ord.id, p.id, p.sku, p.creative_name, rest, Number(p.price_paise), groups.length ? 'addon' : 'single']);
      } else {
        await client.query('INSERT INTO order_items (order_id, product_id, sku_snapshot, name_snapshot, qty, unit_price_paise, line_type, component_manifest) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
          [ord.id, p.id, p.sku, p.creative_name, r.qty, Number(p.price_paise), p.per_set ? 'per_set' : 'single', p.set_components ? JSON.stringify(p.set_components) : null]);
      }
    }

    // ---- Stock reservation ----
    // stock_mode 'vendor' (default, founder selling model 2026-11-30): orders are
    // fulfilled via vendor/manufacturer, so uncounted physical stock never blocks an
    // order; the reservation row is still recorded for the audit trail.
    // stock_mode 'counted': conditional update; rowcount 0 = out of stock (hard block).
    const vendorMode = (config.stock_mode || 'vendor') === 'vendor';
    const exp = new Date(Date.now() + (config.reservation_expiry_minutes || 30) * 60000);
    for (const r of itemRows) {
      if (!vendorMode) {
        const upd = await client.query(
          'UPDATE inventory SET reserved = reserved + $2 WHERE sku = $1 AND on_hand - reserved - damaged >= $2',
          [r.product.sku, r.qty]);
        if (upd.rowCount === 0) throw Object.assign(new Error(`${r.product.creative_name} is out of stock right now.`), { code: 'OUT_OF_STOCK' });
      }
      await client.query('INSERT INTO stock_reservations (order_id, sku, qty, expires_at) VALUES ($1,$2,$3,$4)', [ord.id, r.product.sku, r.qty, exp]);
      await client.query("INSERT INTO stock_movements (sku, type, qty_delta, order_id, actor, reason) VALUES ($1,'reserved',$2,$3,'system',$4)",
        [r.product.sku, r.qty, ord.id, vendorMode ? 'checkout reservation (vendor-fulfilled)' : 'checkout reservation']);
    }

    // ---- Offer side-effects ----
    // Mitti Points settle ONLY at admin confirm (verifyPayment) — at request time the
    // promised points are recorded in offers_ledger and count as RESERVED (see
    // lib/points.js reservedPoints). No ledger row is written here.
    if (couponRow && applied.coupon > 0) {
      // Conditional increment (B-13): the cap can never be crossed even if two
      // checkouts race past the proposal check.
      const cu = await client.query(
        'UPDATE coupons SET used_count = used_count + 1 WHERE id = $1 AND (usage_cap IS NULL OR used_count < usage_cap)', [couponRow.id]);
      if (cu.rowCount === 0) throw Object.assign(new Error('That coupon has just been fully used. Please place the order without it.'), { code: 'VALIDATION' });
    }
    let referralId = null;
    if (referralRow) {
      referralId = (await client.query(
        'INSERT INTO referrals (referrer_customer_id, referee_customer_id, code, order_id, status) VALUES ($1,$2,$3,$4,$5) RETURNING id',
        [referralRow.referrer_id, cust.id, referralRow.code, ord.id, applied.referral > 0 ? 'discount_applied' : 'attributed'])).rows[0].id;
    }
    await client.query('INSERT INTO shipping_calculations (order_id, rule_version, shipping_rule, fulfilment, units_charged, per_pot_paise, total_paise, label_shown) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [ord.id, config.version, priced.rule, input.fulfilment, priced.shipUnits,
       input.fulfilment === 'pickup' ? 0 : (input.fulfilment === 'local' ? config.delivery.local_delivery.shipping : config.delivery.pan_india_shipped.shipping) * 100,
       priced.shipping * 100, priced.shippingLabel]);
    // Phase-3 fix (F-03 creator accrual): a creator link (?creator=CODE,
    // persisted by the storefront and sent with the order) is recorded on
    // the offers ledger at order time; commission accrues at admin confirm
    // (verifyPayment). Only an APPROVED creator's code is recorded, and a
    // creator never earns on their own order. No payout path exists.
    let creatorCode = null;
    const rawCreator = String(input.creatorCode || '').trim().toUpperCase().slice(0, 40);
    if (rawCreator) {
      const cr = (await client.query(
        "SELECT id, customer_id FROM creators WHERE unique_code = $1 AND status = 'approved'", [rawCreator])).rows[0];
      if (cr && cr.customer_id !== cust.id) creatorCode = rawCreator;
    }
    await client.query('INSERT INTO offers_ledger (order_id, goods_paise, offer_value_paise, components, allowance_at_checkout, trimmed, window_snapshot) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [ord.id, priced.goods * 100, discountRs * 100,
       JSON.stringify({ points: applied.points, coupon: applied.coupon, referral: applied.referral,
         coupon_code: couponRow ? couponRow.code : null,
         creator_code: creatorCode,
         seed: { packets: seedPackets, priced_packets: priced.seedPackets, paused: pauses.seeds, value_status: seedStatus, value_rs: 0 },
         gift: 0, proposed, steps: offerResult.steps }),
       offerResult.allowance * 100, offerResult.trimmed,
       JSON.stringify({ sumG: window.sumG, sumO: window.sumO, count: window.count })]);
    await client.query("INSERT INTO payments (order_id, method, amount_paise, status) VALUES ($1,'upi_manual',$2,'pending')",
      [ord.id, (priced.goods - discountRs + priced.shipping) * 100]);
    await client.query("INSERT INTO fulfilment_tasks (order_id, stage) VALUES ($1,'stock_check')", [ord.id]);
    await client.query("INSERT INTO message_jobs (kind, recipient, template_name, payload, status) VALUES ('internal_alert',$1,'alert_new_order',$2,'queued')",
      [process.env.INTERNAL_ALERT_PHONE || 'unconfigured', JSON.stringify({ order_number: num, total_paise: ord.total_paise })]);
    await history(client, ord.id, 'order', null, 'created', 'system');
    await history(client, ord.id, 'payment', 'not_initiated', 'pending', 'system');
    await history(client, ord.id, 'fulfilment', 'awaiting_reservation', 'stock_reserved', 'system');
    return { order: ord, applied, offerResult, sessionBlocked };
  });
}

// Payment verification = ADMIN CONFIRM (manual era: named admin action only — never
// a customer claim). This is the one moment Mitti Points settle: the promised spend
// is debited and the earn is credited, both here and nowhere else.
async function verifyPayment(orderId, actor, { providerTxnRef } = {}) {
  const config = await getConfig();
  return withTx(async (client) => {
    const o = (await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId])).rows[0];
    if (!o) throw Object.assign(new Error('Order not found.'), { code: 'NOT_FOUND' });
    if (o.status_payment !== 'pending' && o.status_payment !== 'verification_pending')
      throw Object.assign(new Error(`Payment cannot be verified from state ${o.status_payment}.`), { code: 'VALIDATION' });
    // Complete-edit fix (V1): in vendor stock mode, a manual payment confirm
    // requires the vendor-confirmation tick first — the site promises "we
    // tell you before taking payment", so the vendor's YES must be recorded
    // before money is confirmed. Webhook verifies (gateway era) are exempt:
    // there the money has already moved and must be recorded, not blocked.
    const vendorModeEarly = (config.stock_mode || 'vendor') === 'vendor';
    if (vendorModeEarly && !String(actor || '').startsWith('webhook:') && !o.vendor_confirmed_at)
      throw Object.assign(new Error('Pehle vendor se confirm karke "Vendor confirmed" tick karein — uske baad hi payment verify hoga.'), { code: 'VENDOR_CONFIRM_REQUIRED' });
    // Complete-edit fix (F-02): a reservation that expired while the order sat
    // unpaid left fulfilment at 'awaiting_reservation' — payment puts it back
    // on the normal track.
    if (o.status_fulfilment === 'awaiting_reservation') {
      await client.query("UPDATE orders SET status_fulfilment = 'stock_reserved' WHERE id = $1", [orderId]);
      await history(client, orderId, 'fulfilment', 'awaiting_reservation', 'stock_reserved', actor, 'payment verified after reservation expiry');
    }
    await client.query("UPDATE payments SET status = 'paid', verified_by = $2, verified_at = now(), provider_txn_ref = $3 WHERE order_id = $1 AND status IN ('pending','verification_pending')",
      [orderId, actor, providerTxnRef || null]);
    await client.query("UPDATE orders SET status_payment = 'paid', status_order = 'confirmed' WHERE id = $1", [orderId]);
    const vendorMode = (config.stock_mode || 'vendor') === 'vendor';
    // Deduct reserved stock (counted mode only; vendor mode never touched inventory)
    const res = await client.query("SELECT * FROM stock_reservations WHERE order_id = $1 AND status = 'active'", [orderId]);
    const consumedBySku = {};
    for (const r of res.rows) {
      if (!vendorMode) await client.query('UPDATE inventory SET on_hand = on_hand - $2, reserved = reserved - $2 WHERE sku = $1', [r.sku, r.qty]);
      await client.query("UPDATE stock_reservations SET status = 'consumed' WHERE id = $1", [r.id]);
      await client.query("INSERT INTO stock_movements (sku, type, qty_delta, order_id, actor, reason) VALUES ($1,'deducted',$2,$3,$4,$5)", [r.sku, -r.qty, orderId, actor, vendorMode ? 'payment verified (vendor-fulfilled)' : 'payment verified']);
      consumedBySku[r.sku] = (consumedBySku[r.sku] || 0) + r.qty;
    }
    if (!vendorMode) {
      // If a reservation EXPIRED before payment (sweeper released it), the pieces are
      // still owed: direct-deduct the shortfall against live availability, or fail loudly.
      const needed = await client.query(
        'SELECT sku_snapshot AS sku, SUM(qty)::int AS qty FROM order_items WHERE order_id = $1 AND product_id IS NOT NULL GROUP BY sku_snapshot', [orderId]);
      for (const n of needed.rows) {
        const short = n.qty - (consumedBySku[n.sku] || 0);
        if (short <= 0) continue;
        const upd = await client.query(
          'UPDATE inventory SET on_hand = on_hand - $2 WHERE sku = $1 AND on_hand - reserved - damaged >= $2', [n.sku, short]);
        if (upd.rowCount === 0) throw Object.assign(new Error(`Cannot verify payment: ${n.sku} no longer has ${short} piece(s) available (its reservation had expired). Check stock before verifying.`), { code: 'OUT_OF_STOCK' });
        await client.query("INSERT INTO stock_movements (sku, type, qty_delta, order_id, actor, reason) VALUES ($1,'deducted',$2,$3,$4,'payment verified — reservation had expired, direct deduct')", [n.sku, -short, orderId, actor]);
      }
    }
    // ---- Mitti Points settle (spend + earn, this moment only) ----
    const settled = await settlePointsAtConfirm(client, o, actor, config);
    // Phase-3 fix (F-03): creator commission accrues HERE, at admin confirm
    // (same moment points settle) — 6% (config.creator_commission.percent)
    // of the paid goods value after discounts, born 'pending_approval'.
    // Idempotent: one accrual row per order. Refund reverses it (existing
    // refundOrder path); failed refund restores it (existing rollback).
    // Payout stays founder-gated — there is still no payout path.
    {
      const led2 = (await client.query('SELECT components FROM offers_ledger WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1', [orderId])).rows[0];
      const code = led2 && led2.components && led2.components.creator_code;
      if (code) {
        const cr = (await client.query(
          "SELECT id FROM creators WHERE unique_code = $1 AND status = 'approved'", [String(code).toUpperCase()])).rows[0];
        const exists = cr && (await client.query('SELECT 1 FROM commission_ledger WHERE order_id = $1 LIMIT 1', [orderId])).rows[0];
        if (cr && !exists) {
          const pct = (config.creator_commission && config.creator_commission.percent != null) ? Number(config.creator_commission.percent) : 6;
          const eligiblePaise = Math.max(0, Number(o.goods_paise) - Number(o.discount_paise || 0));
          const amountPaise = Math.floor(eligiblePaise * pct / 100);
          if (amountPaise > 0) {
            await client.query(
              "INSERT INTO commission_ledger (creator_id, order_id, eligible_revenue_paise, rate_percent, amount_paise, status) VALUES ($1,$2,$3,$4,$5,'pending_approval')",
              [cr.id, orderId, eligiblePaise, pct, amountPaise]);
            await audit(client, actor, 'creator.commission_accrue', 'orders', orderId, null, { creator_id: cr.id, code: String(code).toUpperCase(), amount_paise: amountPaise, rate_percent: pct });
          }
        }
      }
    }
    await history(client, orderId, 'payment', o.status_payment, 'paid', actor, 'manual verification');
    await history(client, orderId, 'order', o.status_order, 'confirmed', actor);
    await audit(client, actor, 'payment.verify', 'orders', orderId, { payment: o.status_payment }, { payment: 'paid', points: settled });
    return { ok: true, points: settled };
  });
}

// Settle Mitti Points at admin confirm: debit the points promised at checkout
// (offers_ledger) and credit the earn (10/pot, max 50/order, 45-day expiry).
// Issuance pause stops the EARN only — a promised spend is always honoured.
// Recheck (fix round R6): promised points may have EXPIRED while the order sat
// pending. Debit only what is still actually available for this order (live
// balance minus other orders' reservations); any shortfall is audited, never
// silently debited into a negative balance.
async function settlePointsAtConfirm(client, order, actor, config) {
  const out = { spent: 0, earned: 0, shortfall: 0 };
  if (!order.customer_id) return out;
  // Serialise settles per customer (B-05): two confirms at once must not both
  // read the same pre-debit balance.
  await client.query('SELECT id FROM customers WHERE id = $1 FOR UPDATE', [order.customer_id]);
  const led = (await client.query('SELECT components FROM offers_ledger WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1', [order.id])).rows[0];
  const promised = led && led.components ? Math.max(0, parseInt(led.components.points, 10) || 0) : 0;
  if (promised > 0) {
    const b = await pointsLib.buckets(client, order.customer_id);
    // Settle runs AFTER verifyPayment flips status_payment to 'paid', so
    // reservedPoints() here counts only OTHER pending orders — exactly the
    // amount that must stay untouched. What remains is available for this order.
    const reserved = await pointsLib.reservedPoints(client, order.customer_id);
    const availForThis = Math.max(0, b.available - reserved);
    const debit = Math.min(promised, availForThis);
    out.shortfall = promised - debit;
    if (debit > 0) {
      await client.query(
        "INSERT INTO points_ledger (customer_id, type, points, order_id, status) VALUES ($1,'redeem',$2,$3,'available')",
        [order.customer_id, -debit, order.id]);
      out.spent = debit;
    }
    if (out.shortfall > 0) {
      await audit(client, actor, 'points.settle_shortfall', 'orders', order.id,
        { promised }, { debited: debit, shortfall: out.shortfall, note: 'promised points expired before confirm; discount already in order total, ledger not driven negative' });
    }
  }
  if (!(await opsState.getPause(client, 'points_paused'))) {
    const items = (await client.query('SELECT * FROM order_items WHERE order_id = $1', [order.id])).rows;
    let pots = 0;
    for (const it of items) {
      if (it.line_type === 'set_price_line') continue;
      if (it.line_type === 'per_set') { const comps = it.component_manifest || []; pots += it.qty * Math.max(1, Array.isArray(comps) ? comps.length : 1); }
      else pots += it.qty;
    }
    const perPot = (config.points && config.points.earn_per_pot) || 10;
    const maxEarn = (config.points && config.points.earn_max_per_order) || 50;
    const expireDays = (config.points && config.points.expire_days) || 45;
    const pts = Math.min(maxEarn, pots * perPot);
    if (pts > 0) {
      await client.query(
        "INSERT INTO points_ledger (customer_id, type, points, order_id, expires_at, status) VALUES ($1,'earn_purchase',$2,$3, now() + ($4 || ' days')::interval, 'available')",
        [order.customer_id, pts, order.id, String(expireDays)]);
      out.earned = pts;
    }
  }
  return out;
}

const FULFILMENT_FLOW = ['stock_reserved', 'stock_verified', 'picking', 'qc_pending', 'packed', 'dispatch_ready', 'shipped', 'out_for_delivery', 'delivered'];
async function submitQC(orderId, actor, { photoRefs, packingEvidenceRef, passed }) {
  return withTx(async (client) => {
    // Complete-edit fix (B-16): QC only on a real, live order; `passed` must
    // be an explicit boolean — a missing field used to default to PASSED.
    const o = (await client.query('SELECT status_order FROM orders WHERE id = $1', [orderId])).rows[0];
    if (!o) throw Object.assign(new Error('Order not found.'), { code: 'NOT_FOUND' });
    if (o.status_order === 'cancelled') throw Object.assign(new Error('This order is cancelled — QC cannot be recorded.'), { code: 'VALIDATION' });
    if (typeof passed !== 'boolean') throw Object.assign(new Error('QC result (passed true/false) is required.'), { code: 'VALIDATION' });
    const rec = (await client.query('INSERT INTO qc_records (order_id, photo_refs, packing_evidence_ref, passed, checked_by) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [orderId, photoRefs || [], packingEvidenceRef || null, passed, actor])).rows[0];
    await client.query("UPDATE fulfilment_tasks SET stage = 'qc', checklist = $2, updated_at = now() WHERE order_id = $1",
      [orderId, JSON.stringify({ qc_record: rec.id, passed: rec.passed })]);
    return rec;
  });
}

async function advanceFulfilment(orderId, toState, actor, extra = {}) {
  return withTx(async (client) => {
    const o = (await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId])).rows[0];
    if (!o) throw Object.assign(new Error('Order not found.'), { code: 'NOT_FOUND' });
    // Complete-edit fix (B-11): fulfilment may only move on a CONFIRMED, PAID
    // order. Before, an unpaid or cancelled order could be walked all the way
    // to "delivered" by mistake.
    if (o.status_order === 'cancelled') throw Object.assign(new Error('This order is cancelled — it cannot move forward.'), { code: 'VALIDATION' });
    if (!['paid', 'partially_refunded'].includes(o.status_payment) || o.status_order !== 'confirmed')
      throw Object.assign(new Error('Payment must be verified (order confirmed) before fulfilment can move.'), { code: 'NOT_CONFIRMED' });
    const cur = o.status_fulfilment;
    const ci = FULFILMENT_FLOW.indexOf(cur), ti = FULFILMENT_FLOW.indexOf(toState);
    if (ti !== ci + 1) throw Object.assign(new Error(`Invalid fulfilment transition ${cur} -> ${toState}.`), { code: 'VALIDATION' });
    if (toState === 'packed') {
      // QC GATE (§7.3): no override flag exists in v1. Complete-edit fix
      // (B-16): the LATEST QC record decides — an old pass followed by a fail
      // no longer opens the gate.
      const qc = (await client.query('SELECT * FROM qc_records WHERE order_id = $1 ORDER BY checked_at DESC, id DESC LIMIT 1', [orderId])).rows[0];
      if (!qc || qc.passed !== true || (qc.photo_refs || []).length < 3 || !qc.packing_evidence_ref)
        throw Object.assign(new Error('Packed is blocked: the latest QC record must be PASSED with at least 3 photos of the exact pieces plus packing evidence.'), { code: 'QC_GATE' });
    }
    if (toState === 'shipped') {
      // Phase-3 fix (F-04): a PICKUP order has no courier and no tracking
      // reference — the admin used to have to invent one. Pickup now ships
      // with an honest 'PICKUP' shipment row; delivery orders still require
      // a real tracking reference.
      if (o.fulfilment === 'pickup') {
        await client.query("INSERT INTO shipments (order_id, carrier, tracking_ref, dispatched_at) VALUES ($1,'Pickup','PICKUP',now())", [orderId]);
      } else {
        if (!extra.trackingRef) throw Object.assign(new Error('A shipment with a tracking reference is required before dispatch; a label alone never marks dispatch.'), { code: 'VALIDATION' });
        await client.query('INSERT INTO shipments (order_id, carrier, tracking_ref, dispatched_at) VALUES ($1,$2,$3,now())', [orderId, extra.carrier || null, extra.trackingRef]);
      }
    }
    if (toState === 'delivered') {
      const upd = await client.query('UPDATE shipments SET delivered_at = now() WHERE order_id = $1', [orderId]);
      // Phase-3 fix (F-04): if no shipment row exists (pickup walked a
      // different path), create the delivered row so downstream logic
      // (referral reward needs shipments.delivered_at) still works.
      if (upd.rowCount === 0)
        await client.query("INSERT INTO shipments (order_id, carrier, tracking_ref, dispatched_at, delivered_at) VALUES ($1,$2,$3,now(),now())",
          [orderId, o.fulfilment === 'pickup' ? 'Pickup' : null, o.fulfilment === 'pickup' ? 'PICKUP' : null]);
      // Points already settled at admin confirm (verifyPayment) — nothing moves here.
    }
    await client.query('UPDATE orders SET status_fulfilment = $2 WHERE id = $1', [orderId, toState]);
    await history(client, orderId, 'fulfilment', cur, toState, actor, extra.reason || null);
    return { ok: true, from: cur, to: toState };
  });
}

// Cancel an order BEFORE admin confirm: releases stock reservations and frees the
// reserved points (they were never debited — settle happens only at confirm).
// A confirmed/paid order cannot be cancelled here; it goes through refundOrder,
// which reverses the settled points.
async function cancelOrder(orderId, actor, { reason } = {}) {
  const config = await getConfig();
  return withTx(async (client) => {
    const o = (await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId])).rows[0];
    if (!o) throw Object.assign(new Error('Order not found.'), { code: 'NOT_FOUND' });
    if (o.status_order === 'cancelled') return { ok: true, already: true };
    if (o.status_payment !== 'pending' && o.status_payment !== 'verification_pending' && o.status_payment !== 'not_initiated')
      throw Object.assign(new Error('This order is already confirmed — use refund to reverse it (points reverse with the refund).'), { code: 'ALREADY_CONFIRMED' });
    const vendorMode = (config.stock_mode || 'vendor') === 'vendor';
    const res = await client.query("SELECT * FROM stock_reservations WHERE order_id = $1 AND status = 'active'", [orderId]);
    for (const r of res.rows) {
      if (!vendorMode) await client.query('UPDATE inventory SET reserved = reserved - $2 WHERE sku = $1', [r.sku, r.qty]);
      await client.query("UPDATE stock_reservations SET status = 'released' WHERE id = $1", [r.id]);
      await client.query("INSERT INTO stock_movements (sku, type, qty_delta, order_id, actor, reason) VALUES ($1,'released',$2,$3,$4,'order cancelled before confirm')", [r.sku, -r.qty, orderId, actor]);
    }
    // Complete-edit fix: give the coupon use back (before, a cancelled order
    // permanently burned one use of a capped coupon).
    const led = (await client.query('SELECT components FROM offers_ledger WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1', [orderId])).rows[0];
    if (led && led.components && led.components.coupon_code && Number(led.components.coupon) > 0)
      await client.query('UPDATE coupons SET used_count = GREATEST(0, used_count - 1) WHERE code = $1', [led.components.coupon_code]);
    await client.query("UPDATE orders SET status_order = 'cancelled', status_payment = 'cancelled' WHERE id = $1", [orderId]);
    await client.query("UPDATE payments SET status = 'cancelled' WHERE order_id = $1 AND status IN ('pending','verification_pending')", [orderId]);
    await history(client, orderId, 'order', o.status_order, 'cancelled', actor, reason || null);
    await history(client, orderId, 'payment', o.status_payment, 'cancelled', actor, reason || null);
    await audit(client, actor, 'order.cancel', 'orders', orderId, { order: o.status_order }, { order: 'cancelled' });
    return { ok: true };
  });
}

async function closeOrder(orderId, actor) {
  return withTx(async (client) => {
    const o = (await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId])).rows[0];
    if (o.status_fulfilment !== 'delivered') throw Object.assign(new Error('Only a delivered order can be closed.'), { code: 'VALIDATION' });
    await client.query("UPDATE orders SET status_order = 'closed', status_fulfilment = 'closed' WHERE id = $1", [orderId]);
    await history(client, orderId, 'order', o.status_order, 'closed', actor);
    await history(client, orderId, 'fulfilment', 'delivered', 'closed', actor);
    return { ok: true };
  });
}

// Refund reversal (one transaction): payment axis, points, referral, commission,
// stock, ROLLING-5 window membership (full refund -> payment 'refunded' leaves window).
// Complete-edit fixes (B-07/B-14): amount must be positive; cumulative refunds can
// never exceed the order total; PARTIAL refunds reverse points proportionally
// (compensating void_refund rows); vendor mode never invents counted stock.
async function refundOrder(orderId, actor, { scope, amountRs, itemAllocation, providerRef } = {}) {
  const config = await getConfig();
  return withTx(async (client) => {
    const o = (await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId])).rows[0];
    if (!o) throw Object.assign(new Error('Order not found.'), { code: 'NOT_FOUND' });
    if (o.status_payment !== 'paid' && o.status_payment !== 'partially_refunded') throw Object.assign(new Error('Only a paid order can be refunded.'), { code: 'VALIDATION' });
    const totalPaise = Number(o.total_paise);
    const already = Number((await client.query(
      "SELECT COALESCE(SUM(amount_paise),0)::bigint AS s FROM refunds WHERE order_id = $1 AND status <> 'failed'", [orderId])).rows[0].s);
    const remaining = totalPaise - already;
    if (remaining <= 0) throw Object.assign(new Error('This order has already been fully refunded.'), { code: 'VALIDATION' });
    let amountPaise = amountRs != null ? Math.round(Number(amountRs) * 100) : remaining;
    if (!(amountPaise > 0)) throw Object.assign(new Error('Refund amount must be more than zero.'), { code: 'VALIDATION' });
    if (amountPaise > remaining)
      throw Object.assign(new Error(`Refund cannot exceed the remaining Rs ${remaining / 100} on this order.`), { code: 'VALIDATION' });
    const isFull = scope === 'full' || amountPaise >= remaining;
    if (isFull) amountPaise = remaining;
    // ROLLING-5 allocation: when the admin UI does not send one, derive it
    // proportionally so the window maths stays honest (was always NULL before).
    const alloc = itemAllocation || {
      goods_reduction_paise: Math.round(Number(o.goods_paise) * amountPaise / totalPaise),
      offer_reduction_paise: Math.round(Number(o.offer_value_paise) * amountPaise / totalPaise),
    };
    const rf = (await client.query('INSERT INTO refunds (order_id, amount_paise, scope, item_allocation, initiated_by, provider_ref) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
      [orderId, amountPaise, isFull ? 'full' : 'partial', JSON.stringify(alloc), actor, providerRef || null])).rows[0];
    const newPay = isFull ? 'refunded' : 'partially_refunded';
    await client.query('UPDATE orders SET status_payment = $2 WHERE id = $1', [orderId, newPay]);
    await client.query('UPDATE payments SET status = $2 WHERE order_id = $1', [orderId, newPay]);
    await history(client, orderId, 'payment', o.status_payment, newPay, actor, 'refund ' + rf.id);
    const vendorMode = (config.stock_mode || 'vendor') === 'vendor';
    if (o.customer_id) {
      // Proportional points reversal (partial AND the partial part of a
      // later-full refund). Targets are computed on the CUMULATIVE refunded
      // fraction so repeated partials converge exactly, never overshoot.
      const cumFrac = (already + amountPaise) / totalPaise;
      const earnRow = (await client.query(
        "SELECT COALESCE(SUM(points),0)::int AS pts FROM points_ledger WHERE order_id = $1 AND type = 'earn_purchase' AND status IN ('locked','available')", [orderId])).rows[0];
      const redeemRow = (await client.query(
        "SELECT COALESCE(SUM(-points),0)::int AS pts FROM points_ledger WHERE order_id = $1 AND type = 'redeem'", [orderId])).rows[0];
      const comp = (await client.query(
        `SELECT COALESCE(SUM(-points) FILTER (WHERE points < 0),0)::int AS earn_reversed,
                COALESCE(SUM(points) FILTER (WHERE points > 0),0)::int AS redeem_restored
           FROM points_ledger WHERE order_id = $1 AND type = 'void_refund'`, [orderId])).rows[0];
      const earnTotal = Number(earnRow.pts), redeemTotal = Number(redeemRow.pts);
      const earnTarget = Math.round(earnTotal * cumFrac), redeemTarget = Math.round(redeemTotal * cumFrac);
      const earnDelta = earnTarget - Number(comp.earn_reversed);
      const redeemDelta = redeemTarget - Number(comp.redeem_restored);
      if (!isFull) {
        if (earnDelta > 0) await client.query(
          "INSERT INTO points_ledger (customer_id, type, points, order_id, status) VALUES ($1,'void_refund',$2,$3,'available')",
          [o.customer_id, -earnDelta, orderId]);
        if (redeemDelta > 0) await client.query(
          "INSERT INTO points_ledger (customer_id, type, points, order_id, status) VALUES ($1,'void_refund',$2,$3,'available')",
          [o.customer_id, redeemDelta, orderId]);
      } else {
        // Full refund: first neutralise any partial compensations, then the
        // standard full reversal (void earn lots + restore redeemed points).
        if (Number(comp.earn_reversed) > 0) await client.query(
          "INSERT INTO points_ledger (customer_id, type, points, order_id, status) VALUES ($1,'void_refund',$2,$3,'available')",
          [o.customer_id, Number(comp.earn_reversed), orderId]);
        if (Number(comp.redeem_restored) > 0) await client.query(
          "INSERT INTO points_ledger (customer_id, type, points, order_id, status) VALUES ($1,'void_refund',$2,$3,'available')",
          [o.customer_id, -Number(comp.redeem_restored), orderId]);
        // R9: remember exactly which earn lots this refund voids, on the
        // refund row itself — if the refund later FAILS, markRefundSent
        // restores precisely these lots (never lots voided by undo/cancel).
        const voidIds = (await client.query(
          "SELECT id FROM points_ledger WHERE order_id = $1 AND type::text LIKE 'earn%' AND status IN ('locked','available')", [orderId])).rows.map(r => r.id);
        await client.query("UPDATE points_ledger SET status = 'voided' WHERE order_id = $1 AND type::text LIKE 'earn%' AND status IN ('locked','available')", [orderId]);
        if (voidIds.length) await client.query(
          "UPDATE refunds SET item_allocation = COALESCE(item_allocation,'{}'::jsonb) || jsonb_build_object('voided_earn_lot_ids', $2::jsonb) WHERE id = $1",
          [rf.id, JSON.stringify(voidIds)]);
        if (redeemTotal > 0) await client.query(
          "INSERT INTO points_ledger (customer_id, type, points, order_id, status) VALUES ($1,'void_refund',$2,$3,'available')",
          [o.customer_id, redeemTotal, orderId]);
      }
    }
    if (isFull) {
      // R19 fix (failed-full-refund leftover): remember exactly what this
      // full refund reverses, on the refund row itself — if the refund
      // later FAILS, markRefundSent rolls precisely these back (stock,
      // referral, commission, fulfilment), the same pattern as the R9
      // voided earn lots. Before, a failed full refund left phantom stock
      // on_hand and referral/commission stuck at void/reversed.
      const rollback = { stock: [], referrals: [], commission: [], fulfilmentPrev: null };
      // Stock back — counted mode only (B-14: vendor mode never deducted
      // on_hand, so "returning" it invented phantom stock).
      if (!vendorMode) {
        const movs = await client.query("SELECT sku, SUM(-qty_delta) AS qty FROM stock_movements WHERE order_id = $1 AND type = 'deducted' GROUP BY sku", [orderId]);
        for (const m of movs.rows) {
          await client.query('UPDATE inventory SET on_hand = on_hand + $2 WHERE sku = $1', [m.sku, Number(m.qty)]);
          await client.query("INSERT INTO stock_movements (sku, type, qty_delta, order_id, actor, reason) VALUES ($1,'returned',$2,$3,$4,'full refund reversal')", [m.sku, Number(m.qty), orderId, actor]);
          rollback.stock.push({ sku: m.sku, qty: Number(m.qty) });
        }
      }
      rollback.referrals = (await client.query("SELECT id, status FROM referrals WHERE order_id = $1 AND status <> 'void'", [orderId])).rows.map(r => ({ id: r.id, status: r.status }));
      await client.query("UPDATE referrals SET status = 'void' WHERE order_id = $1", [orderId]);
      // Phase-3 fix (F-05): a FULL refund gives the coupon use back, exactly
      // like cancel-before-confirm does (cancelOrder). Recorded on the
      // rollback so a FAILED full refund re-consumes it (markRefundSent).
      rollback.coupon_code = null;
      const ledC = (await client.query('SELECT components FROM offers_ledger WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1', [orderId])).rows[0];
      if (ledC && ledC.components && ledC.components.coupon_code && Number(ledC.components.coupon) > 0) {
        await client.query('UPDATE coupons SET used_count = GREATEST(0, used_count - 1) WHERE code = $1', [ledC.components.coupon_code]);
        rollback.coupon_code = ledC.components.coupon_code;
      }
      rollback.commission = (await client.query("SELECT id, status FROM commission_ledger WHERE order_id = $1 AND status <> 'reversed'", [orderId])).rows.map(r => ({ id: r.id, status: r.status }));
      await client.query("UPDATE commission_ledger SET status = 'reversed' WHERE order_id = $1", [orderId]);
      if (o.status_fulfilment === 'delivered' || o.status_fulfilment === 'closed') {
        rollback.fulfilmentPrev = o.status_fulfilment;
        await client.query("UPDATE orders SET status_fulfilment = 'return_received' WHERE id = $1", [orderId]);
      }
      await client.query(
        "UPDATE refunds SET item_allocation = COALESCE(item_allocation,'{}'::jsonb) || jsonb_build_object('full_refund_rollback', $2::jsonb) WHERE id = $1",
        [rf.id, JSON.stringify(rollback)]);
    }
    await audit(client, actor, 'refund.initiate', 'orders', orderId, { payment: o.status_payment }, { payment: newPay, refund_id: rf.id, amount_paise: amountPaise });
    return { ok: true, refund: rf };
  });
}

async function trackOrder(orderNumber, phone) {
  const r = await query('SELECT * FROM orders WHERE order_number = $1', [orderNumber]);
  const o = r.rows[0];
  if (!o || o.phone_snapshot !== String(phone || '').replace(/\D/g, '').slice(-10)) return null;
  const ship = (await query('SELECT carrier, tracking_ref, dispatched_at, delivered_at FROM shipments WHERE order_id = $1 ORDER BY dispatched_at DESC NULLS LAST LIMIT 1', [o.id])).rows[0];
  // Rebuild 2026-12-02 (S40/S45/S46/S47): the customer status now covers
  // packed, returned, refund-started vs refund-done, and replacement links —
  // before, packed/partial-refund orders read as plain "Confirmed" here
  // while the account page said something else.
  const refundRow = (await query(
    "SELECT amount_paise, status FROM refunds WHERE order_id = $1 AND status <> 'failed' ORDER BY initiated_at DESC LIMIT 1", [o.id])).rows[0];
  const refundPending = !!(refundRow && refundRow.status === 'initiated');
  // Complete-edit fix: return a stable status KEY so the frontend can show
  // the status in the customer's own language (before, Hindi mode showed the
  // server's English sentence). `status` stays as the English fallback.
  const statusKey =
    o.status_order === 'cancelled' ? 'cancelled' :
    o.status_fulfilment === 'return_received' ? 'returned' :
    refundPending ? 'refund_pending' :
    o.status_payment === 'refunded' ? 'refunded' :
    o.status_payment === 'partially_refunded' ? 'partially_refunded' :
    o.status_fulfilment === 'delivered' || o.status_fulfilment === 'closed' ? 'delivered' :
    o.status_fulfilment === 'out_for_delivery' ? 'out_for_delivery' :
    o.status_fulfilment === 'shipped' ? 'shipped' :
    o.status_fulfilment === 'packed' || o.status_fulfilment === 'dispatch_ready' ? 'packed' :
    o.status_payment === 'paid' ? 'confirmed' : 'payment_pending';
  const customerStatus = {
    cancelled: 'Cancelled', refunded: 'Refunded', partially_refunded: 'Partly refunded',
    refund_pending: 'Refund started', returned: 'Returned', delivered: 'Delivered',
    out_for_delivery: 'Out for delivery', shipped: 'Shipped', packed: 'Packed',
    confirmed: 'Confirmed — being prepared', payment_pending: 'Payment pending — we will call to confirm',
  }[statusKey];
  // Replacement linkage both ways (S47): this order replaces an older one,
  // and/or a free replacement was sent for this order.
  let replacedOrderNumber = null, replacementOrderNumber = null;
  if (o.replacement_of) {
    const orig = (await query('SELECT order_number FROM orders WHERE id = $1', [o.replacement_of])).rows[0];
    replacedOrderNumber = orig ? orig.order_number : null;
  }
  const rep = (await query('SELECT order_number FROM orders WHERE replacement_of = $1 LIMIT 1', [o.id])).rows[0];
  if (rep) replacementOrderNumber = rep.order_number;
  return {
    order_number: o.order_number, status: customerStatus, statusKey,
    total: 'Rs ' + (Number(o.total_paise) / 100).toLocaleString('en-IN'),
    totalPaise: Number(o.total_paise),
    tracking: ship && ship.tracking_ref ? { carrier: ship.carrier, ref: ship.tracking_ref } : null,
    placed_at: o.created_at,
    refund: refundRow ? { amountRs: Number(refundRow.amount_paise) / 100, status: refundRow.status } : null,
    isReplacement: !!o.replacement_of, replacedOrderNumber, replacementOrderNumber,
    // Fix round R6: customer may cancel only before admin confirm.
    cancellable: o.status_order !== 'cancelled' && ['pending', 'verification_pending'].includes(o.status_payment),
  };
}

// Customer self-cancel: order number + phone must match (same proof as tracking).
// Only works before admin confirm — cancelOrder itself enforces that.
async function cancelOrderByCustomer(orderNumber, phone) {
  const r = await query('SELECT id, phone_snapshot FROM orders WHERE order_number = $1', [orderNumber]);
  const o = r.rows[0];
  if (!o || o.phone_snapshot !== String(phone || '').replace(/\D/g, '').slice(-10)) return null;
  return cancelOrder(o.id, 'customer', { reason: 'customer cancelled before confirm' });
}

// ---- Complete-edit additions (owner controls the audit found missing) ----

// Vendor confirmation tick (V1/V2): records that the vendor/manufacturer said
// YES for this order. Required before manual payment verification in vendor mode.
async function vendorConfirm(orderId, actor) {
  return withTx(async (client) => {
    const o = (await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId])).rows[0];
    if (!o) throw Object.assign(new Error('Order not found.'), { code: 'NOT_FOUND' });
    if (o.status_order === 'cancelled') throw Object.assign(new Error('This order is cancelled.'), { code: 'VALIDATION' });
    await client.query('UPDATE orders SET vendor_confirmed_at = now(), vendor_confirmed_by = $2 WHERE id = $1', [orderId, actor]);
    await client.query("UPDATE fulfilment_tasks SET stage = 'vendor_confirmed', updated_at = now() WHERE order_id = $1", [orderId]);
    await audit(client, actor, 'order.vendor_confirm', 'orders', orderId, null, { vendor_confirmed: true });
    return { ok: true };
  });
}

// Address correction (S3): allowed until dispatch; every change is audited.
async function editOrderAddress(orderId, actor, { address, pincode, phone }) {
  return withTx(async (client) => {
    const o = (await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId])).rows[0];
    if (!o) throw Object.assign(new Error('Order not found.'), { code: 'NOT_FOUND' });
    if (['shipped', 'out_for_delivery', 'delivered', 'closed', 'return_received'].includes(o.status_fulfilment))
      throw Object.assign(new Error('This order has already been dispatched — the address can no longer be changed here.'), { code: 'VALIDATION' });
    const addr = String(address || '').trim();
    if (addr.length < 10) throw Object.assign(new Error('Please enter the full corrected address.'), { code: 'VALIDATION' });
    const pin = String(pincode || o.pincode || '').replace(/\D/g, '').slice(0, 6);
    let ph = o.phone_snapshot;
    if (phone != null && String(phone).trim()) {
      ph = String(phone).replace(/\D/g, '').slice(-10);
      if (!/^[6-9]\d{9}$/.test(ph)) throw Object.assign(new Error('Please enter a correct 10-digit mobile number.'), { code: 'VALIDATION' });
    }
    const oldSnap = o.address_snapshot;
    await client.query('UPDATE orders SET address_snapshot = $2, pincode = $3, phone_snapshot = $4 WHERE id = $1',
      [orderId, JSON.stringify({ address: addr, corrected_by: actor, corrected_at: new Date().toISOString() }), pin || null, ph]);
    await audit(client, actor, 'order.address_edit', 'orders', orderId, oldSnap, { address: addr, pincode: pin, phone: ph });
    return { ok: true };
  });
}

// Undo a mistaken payment confirm (F-04): only before any fulfilment progress
// beyond stock_reserved, and only when no points were spent by later orders
// against this order's earn (settle is reversed exactly: earn voided, redeem
// restored, stock reservations re-opened in counted mode).
async function undoConfirm(orderId, actor) {
  const config = await getConfig();
  return withTx(async (client) => {
    const o = (await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId])).rows[0];
    if (!o) throw Object.assign(new Error('Order not found.'), { code: 'NOT_FOUND' });
    if (o.status_payment !== 'paid' || o.status_order !== 'confirmed')
      throw Object.assign(new Error('Only a confirmed (paid) order can be un-confirmed.'), { code: 'VALIDATION' });
    if (o.status_fulfilment !== 'stock_reserved')
      throw Object.assign(new Error('Fulfilment has already started — use refund instead of undo.'), { code: 'VALIDATION' });
    const vendorMode = (config.stock_mode || 'vendor') === 'vendor';
    // Points: void earn, restore redeem (same shapes as full refund).
    await client.query("UPDATE points_ledger SET status = 'voided' WHERE order_id = $1 AND type::text LIKE 'earn%' AND status IN ('locked','available')", [orderId]);
    const redeemed = (await client.query("SELECT COALESCE(SUM(-points),0)::int AS pts FROM points_ledger WHERE order_id = $1 AND type = 'redeem'", [orderId])).rows[0];
    if (Number(redeemed.pts) > 0 && o.customer_id) await client.query(
      "INSERT INTO points_ledger (customer_id, type, points, order_id, status) VALUES ($1,'void_refund',$2,$3,'available')",
      [o.customer_id, Number(redeemed.pts), orderId]);
    // Stock: re-open reservations (counted mode: put the deduction back as reserved).
    if (!vendorMode) {
      const movs = await client.query("SELECT sku, SUM(-qty_delta) AS qty FROM stock_movements WHERE order_id = $1 AND type = 'deducted' GROUP BY sku", [orderId]);
      for (const m of movs.rows) {
        await client.query('UPDATE inventory SET on_hand = on_hand + $2, reserved = reserved + $2 WHERE sku = $1', [m.sku, Number(m.qty)]);
        await client.query("INSERT INTO stock_movements (sku, type, qty_delta, order_id, actor, reason) VALUES ($1,'reserved',$2,$3,$4,'undo confirm — reservation re-opened')", [m.sku, Number(m.qty), orderId, actor]);
      }
    }
    await client.query("UPDATE stock_reservations SET status = 'active' WHERE order_id = $1 AND status = 'consumed'", [orderId]);
    await client.query("UPDATE payments SET status = 'pending', verified_by = NULL, verified_at = NULL WHERE order_id = $1 AND status = 'paid'", [orderId]);
    await client.query("UPDATE orders SET status_payment = 'pending', status_order = 'created' WHERE id = $1", [orderId]);
    await history(client, orderId, 'payment', 'paid', 'pending', actor, 'undo confirm');
    await history(client, orderId, 'order', 'confirmed', 'created', actor, 'undo confirm');
    await audit(client, actor, 'order.undo_confirm', 'orders', orderId, { payment: 'paid' }, { payment: 'pending' });
    return { ok: true };
  });
}

// One step back (A3): fixes a wrongly-tapped fulfilment button. Not allowed
// once shipped (a parcel cannot be un-shipped) or from the first state.
async function stepBackFulfilment(orderId, actor, { reason } = {}) {
  return withTx(async (client) => {
    const o = (await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId])).rows[0];
    if (!o) throw Object.assign(new Error('Order not found.'), { code: 'NOT_FOUND' });
    const ci = FULFILMENT_FLOW.indexOf(o.status_fulfilment);
    if (ci <= 0) throw Object.assign(new Error('This order is already at the first step.'), { code: 'VALIDATION' });
    if (['shipped', 'out_for_delivery', 'delivered'].includes(o.status_fulfilment))
      throw Object.assign(new Error('A dispatched order cannot be stepped back.'), { code: 'VALIDATION' });
    const to = FULFILMENT_FLOW[ci - 1];
    await client.query('UPDATE orders SET status_fulfilment = $2 WHERE id = $1', [orderId, to]);
    await history(client, orderId, 'fulfilment', o.status_fulfilment, to, actor, reason || 'step back (correction)');
    await audit(client, actor, 'order.step_back', 'orders', orderId, { fulfilment: o.status_fulfilment }, { fulfilment: to });
    return { ok: true, from: o.status_fulfilment, to };
  });
}

// Tracking correction (A3): fix a mistyped carrier/reference on the shipment.
async function editTracking(orderId, actor, { carrier, trackingRef }) {
  return withTx(async (client) => {
    const ship = (await client.query('SELECT * FROM shipments WHERE order_id = $1 ORDER BY dispatched_at DESC NULLS LAST LIMIT 1 FOR UPDATE', [orderId])).rows[0];
    if (!ship) throw Object.assign(new Error('No shipment exists for this order yet.'), { code: 'NOT_FOUND' });
    if (!String(trackingRef || '').trim()) throw Object.assign(new Error('Tracking reference is required.'), { code: 'VALIDATION' });
    await client.query('UPDATE shipments SET carrier = $2, tracking_ref = $3 WHERE id = $1',
      [ship.id, carrier || ship.carrier, String(trackingRef).trim()]);
    await audit(client, actor, 'order.tracking_edit', 'orders', orderId, { carrier: ship.carrier, tracking_ref: ship.tracking_ref }, { carrier: carrier || ship.carrier, tracking_ref: String(trackingRef).trim() });
    return { ok: true };
  });
}

// Free replacement (V3): creates a linked Rs 0 order with the same items so
// the replacement travels the same QC/dispatch flow with a full record.
async function createReplacement(orderId, actor) {
  return withTx(async (client) => {
    const o = (await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId])).rows[0];
    if (!o) throw Object.assign(new Error('Order not found.'), { code: 'NOT_FOUND' });
    if (!['paid', 'partially_refunded'].includes(o.status_payment)) throw Object.assign(new Error('Only a paid order can get a free replacement.'), { code: 'VALIDATION' });
    // R9 guard (developer minor): one free replacement per order. A second
    // tap used to mint another Rs 0 order silently. If the replacement
    // itself arrives broken, its own order id gets the next replacement.
    // R11 cleanup: the old query also excluded cancelled replacements, but
    // that branch could never happen — replacements are born paid/confirmed
    // and a paid order cannot be cancelled — so the dead exception is gone.
    const existing = (await client.query(
      "SELECT order_number FROM orders WHERE replacement_of = $1 LIMIT 1", [orderId])).rows[0];
    if (existing) throw Object.assign(
      new Error('This order already has a free replacement (' + existing.order_number + '). One free replacement per order — if the replacement itself is broken, use the replacement order.'),
      { code: 'REPLACEMENT_EXISTS' });
    const num = orderNumber();
    const rep = (await client.query(`
      INSERT INTO orders (order_number, idempotency_key, customer_id, customer_name_snapshot, phone_snapshot,
        address_snapshot, fulfilment, pincode, goods_paise, shipping_paise, discount_paise, total_paise,
        offer_value_paise, seed_packets, seed_value_status, status_order, status_payment, status_fulfilment,
        source, test_mode, config_version, replacement_of, vendor_confirmed_at, vendor_confirmed_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,0,0,0,0,0,0,'unpriced','confirmed','paid','stock_reserved','replacement',$9,$10,$11,now(),$12) RETURNING *`,
      [num, crypto.randomUUID(), o.customer_id, o.customer_name_snapshot, o.phone_snapshot,
       o.address_snapshot, o.fulfilment, o.pincode, o.test_mode, o.config_version, o.id, actor])).rows[0];
    const items = (await client.query('SELECT * FROM order_items WHERE order_id = $1 AND product_id IS NOT NULL', [orderId])).rows;
    for (const it of items)
      await client.query('INSERT INTO order_items (order_id, product_id, sku_snapshot, name_snapshot, qty, unit_price_paise, line_type, component_manifest) VALUES ($1,$2,$3,$4,$5,0,$6,$7)',
        [rep.id, it.product_id, it.sku_snapshot, it.name_snapshot, it.qty, it.line_type, it.component_manifest ? JSON.stringify(it.component_manifest) : null]);
    await client.query("INSERT INTO payments (order_id, method, amount_paise, status) VALUES ($1,'replacement',0,'paid')", [rep.id]);
    await client.query("INSERT INTO fulfilment_tasks (order_id, stage) VALUES ($1,'stock_check')", [rep.id]);
    await history(client, rep.id, 'order', null, 'confirmed', actor, 'free replacement for ' + o.order_number);
    await audit(client, actor, 'order.replacement', 'orders', orderId, null, { replacement_order: num });
    return { ok: true, replacement: rep };
  });
}

// Two-step refund closure (A4): the admin records that the money was actually
// sent (UPI reference). Until then the refund stays 'initiated' and shows on
// the dashboard as money still to send.
async function markRefundSent(refundId, actor, { providerRef, failed } = {}) {
  return withTx(async (client) => {
    const rf = (await client.query('SELECT * FROM refunds WHERE id = $1 FOR UPDATE', [refundId])).rows[0];
    if (!rf) throw Object.assign(new Error('Refund not found.'), { code: 'NOT_FOUND' });
    if (rf.status !== 'initiated') throw Object.assign(new Error('This refund is already ' + rf.status + '.'), { code: 'VALIDATION' });
    const next = failed ? 'failed' : 'processed';
    await client.query('UPDATE refunds SET status = $2, provider_ref = COALESCE($3, provider_ref) WHERE id = $1', [refundId, next, providerRef || null]);
    await audit(client, actor, 'refund.' + next, 'orders', rf.order_id, { refund_id: refundId, status: 'initiated' }, { status: next, provider_ref: providerRef || null });
    if (failed) {
      // R8 fix (owner major): a failed refund means the money never left —
      // the order must not stay 'refunded' and vanish from the dashboard.
      // Recompute the payment axis from the refunds that still stand
      // (cumulative cap already ignores failed rows, so the owner can
      // simply initiate the refund again).
      const o = (await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [rf.order_id])).rows[0];
      if (o && ['refunded', 'partially_refunded'].includes(o.status_payment)) {
        const standing = Number((await client.query(
          "SELECT COALESCE(SUM(amount_paise),0)::bigint AS s FROM refunds WHERE order_id = $1 AND status <> 'failed'", [rf.order_id])).rows[0].s);
        const totalPaise = Number(o.total_paise);
        const newPay = standing >= totalPaise && totalPaise > 0 ? 'refunded' : standing > 0 ? 'partially_refunded' : 'paid';
        if (newPay !== o.status_payment) {
          await client.query('UPDATE orders SET status_payment = $2 WHERE id = $1', [rf.order_id, newPay]);
          await client.query('UPDATE payments SET status = $2 WHERE order_id = $1', [rf.order_id, newPay]);
          await history(client, rf.order_id, 'payment', o.status_payment, newPay, actor, 'refund failed ' + refundId + ' — payment axis recomputed');
        }
        // Points (R9 fix, owner major): a failed refund means the money
        // never left, so the points reversal must unwind too.
        // 1) A failed FULL refund had voided the order's earn lots — put
        //    them back (locked again only if their unlock time is still in
        //    the future). Without this the customer lost earned points for
        //    a refund that never happened (30 pts -> 0 in the R9 probe).
        // 2) The void_refund compensation rows are then converged on their
        //    NET sum to the standing fraction's targets. Net (not gross
        //    by-sign) because a full refund's neutralisation rows mix both
        //    signs; the net is the only figure that stays correct after
        //    partial -> full -> failed sequences. For partial-only
        //    histories this inserts exactly the same opposite row as the
        //    old gross logic, so partial behaviour is unchanged.
        // If standing refunds still cover the full total, the full-refund
        // points state (lots voided) is already correct — touch nothing.
        if (o.customer_id && totalPaise > 0 && standing < totalPaise) {
          // Restore exactly the lots the failed full refund voided (ids
          // recorded on the refund row at initiation). Refunds initiated
          // before this recording existed fall back to all voided earn
          // lots of the order.
          const recordedIds = rf.item_allocation && Array.isArray(rf.item_allocation.voided_earn_lot_ids)
            ? rf.item_allocation.voided_earn_lot_ids : null;
          if (recordedIds && recordedIds.length) {
            await client.query(
              `UPDATE points_ledger
                  SET status = CASE WHEN unlock_at IS NOT NULL AND unlock_at > now()
                                    THEN 'locked'::points_status_enum ELSE 'available'::points_status_enum END
                WHERE id = ANY($1::uuid[]) AND status = 'voided'`, [recordedIds]);
          } else if (!recordedIds) {
            await client.query(
              `UPDATE points_ledger
                  SET status = CASE WHEN unlock_at IS NOT NULL AND unlock_at > now()
                                    THEN 'locked'::points_status_enum ELSE 'available'::points_status_enum END
                WHERE order_id = $1 AND type::text LIKE 'earn%' AND status = 'voided'`, [rf.order_id]);
          }
          const cumFrac = standing / totalPaise;
          const earnRow = (await client.query(
            "SELECT COALESCE(SUM(points),0)::int AS pts FROM points_ledger WHERE order_id = $1 AND type = 'earn_purchase' AND status IN ('locked','available')", [rf.order_id])).rows[0];
          const redeemRow = (await client.query(
            "SELECT COALESCE(SUM(-points),0)::int AS pts FROM points_ledger WHERE order_id = $1 AND type = 'redeem'", [rf.order_id])).rows[0];
          const netRow = (await client.query(
            "SELECT COALESCE(SUM(points),0)::int AS net FROM points_ledger WHERE order_id = $1 AND type = 'void_refund'", [rf.order_id])).rows[0];
          const desiredNet = Math.round(Number(redeemRow.pts) * cumFrac) - Math.round(Number(earnRow.pts) * cumFrac);
          const delta = desiredNet - Number(netRow.net);
          if (delta !== 0) await client.query(
            "INSERT INTO points_ledger (customer_id, type, points, order_id, status) VALUES ($1,'void_refund',$2,$3,'available')",
            [o.customer_id, delta, rf.order_id]);
        }
        // R19 fix (failed-full-refund leftover): a failed FULL refund also
        // reversed stock/referral/commission/fulfilment at initiation —
        // unwind those too, from the state recorded on the refund row.
        // Runs whenever the standing refunds no longer cover the full
        // total (same gate as the points restore above).
        if (totalPaise > 0 && standing < totalPaise) {
          const rb = rf.item_allocation && rf.item_allocation.full_refund_rollback;
          if (rb) {
            for (const s of rb.stock || []) {
              await client.query('UPDATE inventory SET on_hand = on_hand - $2 WHERE sku = $1', [s.sku, s.qty]);
              await client.query("INSERT INTO stock_movements (sku, type, qty_delta, order_id, actor, reason) VALUES ($1,'deducted',$2,$3,$4,'failed full refund rollback')", [s.sku, -s.qty, rf.order_id, actor]);
            }
            for (const r of rb.referrals || []) await client.query("UPDATE referrals SET status = $2 WHERE id = $1 AND status = 'void'", [r.id, r.status]);
            // Phase-3 fix (F-05): the failed full refund never happened, so
            // the coupon use it gave back is consumed again.
            if (rb.coupon_code) await client.query('UPDATE coupons SET used_count = used_count + 1 WHERE code = $1', [rb.coupon_code]);
            for (const c of rb.commission || []) await client.query("UPDATE commission_ledger SET status = $2 WHERE id = $1 AND status = 'reversed'", [c.id, c.status]);
            if (rb.fulfilmentPrev) await client.query("UPDATE orders SET status_fulfilment = $2 WHERE id = $1 AND status_fulfilment = 'return_received'", [rf.order_id, rb.fulfilmentPrev]);
          } else {
            // Refunds initiated before rollback recording existed: roll
            // back the 'returned' stock movements once (guarded by the
            // rollback movement's own presence), and restore referral /
            // commission to the state the order's own rows prove.
            const already = (await client.query("SELECT 1 FROM stock_movements WHERE order_id = $1 AND reason = 'failed full refund rollback' LIMIT 1", [rf.order_id])).rows[0];
            if (!already) {
              const movs = await client.query("SELECT sku, SUM(qty_delta) AS qty FROM stock_movements WHERE order_id = $1 AND type = 'returned' AND reason = 'full refund reversal' GROUP BY sku", [rf.order_id]);
              for (const m of movs.rows) {
                await client.query('UPDATE inventory SET on_hand = on_hand - $2 WHERE sku = $1', [m.sku, Number(m.qty)]);
                await client.query("INSERT INTO stock_movements (sku, type, qty_delta, order_id, actor, reason) VALUES ($1,'deducted',$2,$3,$4,'failed full refund rollback')", [m.sku, -Number(m.qty), rf.order_id, actor]);
              }
            }
            const earnRef = (await client.query("SELECT 1 FROM points_ledger WHERE order_id = $1 AND type = 'earn_referral' LIMIT 1", [rf.order_id])).rows[0];
            const led = (await client.query('SELECT components FROM offers_ledger WHERE order_id = $1', [rf.order_id])).rows[0];
            const refStatus = earnRef ? 'points_issued'
              : (o.status_fulfilment === 'delivered' || o.status_fulfilment === 'closed') ? 'delivered'
              : (led && led.components && Number(led.components.referral) > 0) ? 'discount_applied' : 'attributed';
            await client.query("UPDATE referrals SET status = $2 WHERE order_id = $1 AND status = 'void'", [rf.order_id, refStatus]);
            await client.query("UPDATE commission_ledger SET status = 'pending_approval' WHERE order_id = $1 AND status = 'reversed'", [rf.order_id]);
          }
        }
      }
    }
    return { ok: true, status: next };
  });
}

module.exports = { placeOrder, verifyPayment, cancelOrder, cancelOrderByCustomer, submitQC, advanceFulfilment, closeOrder, refundOrder, trackOrder, rollingWindow, orderNumber, previewOffers, computeOfferResult, vendorConfirm, editOrderAddress, undoConfirm, stepBackFulfilment, editTracking, createReplacement, markRefundSent };
