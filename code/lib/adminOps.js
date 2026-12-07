// Admin OS service layer (Phase 3) — every figure computed from real rows; every
// mutation is a named-actor action written to audit_log; stock moves ONLY through
// stock_movements; prices/rules change ONLY via a new business_config version.
// Role matrix (admin_role_enum):
//   read everything ............ all roles incl. auditor_readonly
//   order actions (pay/QC/ship)  owner, super_admin, operations, orders
//   refund ..................... owner, super_admin, operations, finance
//   product publication/images . owner, super_admin, operations, content
//   product availability ....... owner, super_admin, operations, inventory
//   stock adjust / threshold ... owner, super_admin, operations, inventory
//   pause switches ............. owner, super_admin, operations, finance
//   creator decisions .......... owner, super_admin, marketing
//   business_config versions ... owner ONLY
const { query, withTx } = require('../lib/db');
const { getConfig, loadConfig, clearCache } = require('./config');
const ordersSvc = require('./orders');
const opsState = require('./opsState');
const pointsLib = require('./points');
const { checkImageDataUrl } = require('./imageCheck');

// R17 fix (BugHunter INFO): sane upper cap on every admin-entered price.
// The catalogue tops out at Rs 900/pot (sets Rs 1,999); Rs 10,000 leaves
// generous headroom for a future premium line while blocking typo-scale
// figures like Rs 999999 that used to save with a 200.
const MAX_PRICE_RS = 10000;

const ROLES = {
  orderAction: ['owner', 'super_admin', 'operations', 'orders'],
  refund: ['owner', 'super_admin', 'operations', 'finance'],
  productPublish: ['owner', 'super_admin', 'operations', 'content'],
  productAvail: ['owner', 'super_admin', 'operations', 'inventory'],
  stock: ['owner', 'super_admin', 'operations', 'inventory'],
  pauses: ['owner', 'super_admin', 'operations', 'finance'],
  creators: ['owner', 'super_admin', 'marketing'],
  configVersion: ['owner'],
};
function deny(admin, roles) {
  if (!roles.includes(admin.role)) { const e = new Error('Your role (' + admin.role + ') cannot do this.'); e.status = 403; throw e; }
}
async function auditRow(client, admin, action, entity, entityId, oldV, newV) {
  await client.query('INSERT INTO audit_log (actor_type, actor_id, actor_name, action, entity, entity_id, old_value, new_value) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
    ['admin', admin.id, admin.name, action, entity, entityId, oldV ? JSON.stringify(oldV) : null, newV ? JSON.stringify(newV) : null]);
}
const rs = (paise) => ({ paise: Number(paise), rs: Number(paise) / 100, display: 'Rs ' + (Number(paise) / 100).toLocaleString('en-IN') });

// ---------------- Dashboard ----------------
async function dashboard() {
  const one = async (sql, p) => (await query(sql, p)).rows[0];
  const config = await getConfig();
  const vendorMode = (config.stock_mode || 'vendor') === 'vendor';
  // Complete-edit fixes (A9): test orders never enter the money numbers;
  // "collected" is the honest headline (revenue incl. unpaid is kept as a
  // secondary figure); low-stock only speaks in counted mode.
  const today = await one(`
    SELECT COUNT(*)::int AS orders, COALESCE(SUM(total_paise),0)::bigint AS revenue_paise,
           COALESCE(SUM(total_paise) FILTER (WHERE status_payment IN ('paid','partially_refunded')),0)::bigint AS paid_paise
      FROM orders WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date = (now() AT TIME ZONE 'Asia/Kolkata')::date
        AND status_order <> 'cancelled' AND test_mode = false`);
  const pendingQc = await one("SELECT COUNT(*)::int AS n FROM orders WHERE status_fulfilment = 'qc_pending' AND test_mode = false");
  const pendingPay = await one("SELECT COUNT(*)::int AS n FROM orders WHERE status_payment IN ('pending','verification_pending') AND test_mode = false");
  const pendingDispatch = await one("SELECT COUNT(*)::int AS n FROM orders WHERE status_fulfilment IN ('packed','dispatch_ready') AND test_mode = false");
  const lowStock = vendorMode ? [] : (await query(
    `SELECT i.sku, p.creative_name, i.on_hand, i.reserved, i.damaged, i.available, i.low_stock_threshold
       FROM inventory i JOIN products p ON p.sku = i.sku WHERE i.low_stock_threshold > 0 AND i.available <= i.low_stock_threshold ORDER BY i.available, i.sku`)).rows;
  const liability = await pointsLib.outstandingLiability();
  const pauseLine = (config.points && config.points.liability_pause_rs) ?? 1000;
  const pauses = await opsState.getAllPauses();
  const win = await ordersSvc.rollingWindow({ query }, false).catch(() => ({ sumG: 0, sumO: 0, count: 0 }));
  const waFail = await one("SELECT COUNT(*)::int AS n FROM message_jobs WHERE status IN ('failed','rejected')");
  // Phase-3 (F-02 code-side): queued message jobs are visible on the
  // dashboard — with no sender configured they stay queued (never silently
  // dropped), and the owner can see exactly how many are waiting.
  const waQueued = await one("SELECT COUNT(*)::int AS n FROM message_jobs WHERE status = 'queued'");
  // Action lists the owner actually needs (complete-edit additions):
  // R8 fix: panels must carry every field admin.js renders (phone, scope,
  // order_id) — the refunds "Open" button pointed at 'undefined' and the
  // phone column was blank because the queries never selected them.
  // Failed refunds stay visible too: the money still has to go out.
  const vendorPending = (await query(
    `SELECT id, order_number, customer_name_snapshot, phone_snapshot, total_paise, created_at FROM orders
      WHERE vendor_confirmed_at IS NULL AND status_payment IN ('pending','verification_pending')
        AND status_order IN ('created','on_hold') AND test_mode = false ORDER BY created_at LIMIT 50`)).rows;
  const refundsPending = (await query(
    `SELECT rf.id, rf.order_id, rf.scope, rf.status, rf.amount_paise, rf.initiated_at, rf.initiated_by, o.order_number
       FROM refunds rf JOIN orders o ON o.id = rf.order_id
      WHERE rf.status IN ('initiated','failed') ORDER BY rf.initiated_at LIMIT 50`)).rows;
  const staleShipped = (await query(
    `SELECT o.id, o.order_number, o.customer_name_snapshot, o.phone_snapshot, s.carrier, s.tracking_ref, s.dispatched_at FROM orders o
       JOIN shipments s ON s.order_id = o.id
      WHERE o.status_fulfilment IN ('shipped','out_for_delivery') AND s.delivered_at IS NULL
        AND s.dispatched_at <= now() - interval '5 days' AND o.test_mode = false ORDER BY s.dispatched_at LIMIT 50`)).rows;
  const lastSweep = (await query(
    "SELECT created_at FROM audit_log WHERE action = 'sweeper.run' ORDER BY created_at DESC LIMIT 1")).rows[0];
  const openTickets = await one("SELECT COUNT(*)::int AS n FROM support_tickets WHERE status = 'open'");
  return {
    today: { orders: today.orders, revenue: rs(today.revenue_paise), collected: rs(today.paid_paise) },
    pending: { payments: pendingPay.n, qc: pendingQc.n, dispatch: pendingDispatch.n },
    low_stock: lowStock,
    vendor_mode: vendorMode,
    vendor_pending: vendorPending.map(o => ({ ...o, total: rs(o.total_paise) })),
    refunds_pending: refundsPending.map(r => ({ ...r, amount: rs(r.amount_paise) })),
    stale_shipped: staleShipped,
    last_sweep_at: lastSweep ? lastSweep.created_at : null,
    open_tickets: openTickets.n,
    points_liability: { points: liability, ...rs(liability * 100), pause_line_rs: pauseLine, over_line: liability > pauseLine, issuance_paused: !!pauses.points_paused.paused },
    pauses,
    rolling5_live: { window_orders: win.count, sumG_rs: win.sumG, sumO_rs: win.sumO, ratio: win.sumG ? +(win.sumO / win.sumG).toFixed(4) : 0 },
    whatsapp_failures: waFail.n,
    whatsapp_queued: waQueued.n,
    whatsapp_sender_configured: !!(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_NUMBER),
  };
}

// ---------------- Orders ----------------
async function listOrders(f = {}) {
  const where = [], params = [];
  if (f.order) { params.push(f.order); where.push(`status_order = $${params.length}`); }
  if (f.payment) { params.push(f.payment); where.push(`status_payment = $${params.length}`); }
  if (f.fulfilment) { params.push(f.fulfilment); where.push(`status_fulfilment = $${params.length}`); }
  if (f.q) { params.push('%' + f.q + '%'); where.push(`(order_number ILIKE $${params.length} OR customer_name_snapshot ILIKE $${params.length} OR phone_snapshot ILIKE $${params.length})`); }
  const limit = Math.min(200, Math.max(1, parseInt(f.limit, 10) || 50));
  const offset = Math.max(0, parseInt(f.offset, 10) || 0);
  const rows = (await query(
    `SELECT id, order_number, customer_name_snapshot, phone_snapshot, fulfilment, goods_paise, shipping_paise,
            discount_paise, total_paise, seed_packets, status_order, status_payment, status_fulfilment,
            source, test_mode, created_at
       FROM orders ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT ${limit} OFFSET ${offset}`, params)).rows;
  const total = (await query(`SELECT COUNT(*)::int AS n FROM orders ${where.length ? 'WHERE ' + where.join(' AND ') : ''}`, params)).rows[0].n;
  return { total, orders: rows.map(o => ({ ...o, total: rs(o.total_paise), goods: rs(o.goods_paise), shipping: rs(o.shipping_paise), discount: rs(o.discount_paise) })) };
}

async function orderDetail(id) {
  const o = (await query('SELECT * FROM orders WHERE id = $1', [id])).rows[0];
  if (!o) { const e = new Error('Order not found.'); e.status = 404; throw e; }
  const [items, payments, refunds, qc, shipments, history, offers, tasks] = await Promise.all([
    query('SELECT * FROM order_items WHERE order_id = $1', [id]),
    query('SELECT * FROM payments WHERE order_id = $1 ORDER BY created_at', [id]),
    query('SELECT * FROM refunds WHERE order_id = $1 ORDER BY initiated_at', [id]),
    query('SELECT * FROM qc_records WHERE order_id = $1 ORDER BY checked_at', [id]),
    query('SELECT * FROM shipments WHERE order_id = $1 ORDER BY dispatched_at', [id]),
    query('SELECT * FROM order_status_history WHERE order_id = $1 ORDER BY created_at', [id]),
    query('SELECT * FROM offers_ledger WHERE order_id = $1', [id]),
    query('SELECT * FROM fulfilment_tasks WHERE order_id = $1', [id]),
  ]);
  return { order: { ...o, total: rs(o.total_paise), goods: rs(o.goods_paise), shipping: rs(o.shipping_paise), discount: rs(o.discount_paise) },
           items: items.rows, payments: payments.rows, refunds: refunds.rows, qc: qc.rows,
           shipments: shipments.rows, timeline: history.rows, offers: offers.rows[0] || null, tasks: tasks.rows };
}

async function orderAction(admin, body) {
  const { orderId, action } = body || {};
  if (!orderId || !action) { const e = new Error('orderId and action are required.'); e.code = 'VALIDATION'; throw e; }
  if (action === 'refund' || action === 'refund_mark_sent') deny(admin, ROLES.refund); else deny(admin, ROLES.orderAction);
  let out;
  if (action === 'verify_payment') out = await ordersSvc.verifyPayment(orderId, admin.name, { providerTxnRef: body.providerTxnRef || null });
  // Complete-edit fix (B-16): QC pass/fail must be explicit — a missing field
  // no longer defaults to "passed".
  else if (action === 'submit_qc') {
    if (typeof body.passed !== 'boolean') { const e = new Error('QC result (passed true/false) is required.'); e.code = 'VALIDATION'; throw e; }
    out = await ordersSvc.submitQC(orderId, admin.name, { photoRefs: body.photoRefs || [], packingEvidenceRef: body.packingEvidenceRef || null, passed: body.passed });
  }
  else if (action === 'advance') out = await ordersSvc.advanceFulfilment(orderId, body.toState, admin.name, { carrier: body.carrier, trackingRef: body.trackingRef, reason: body.reason });
  else if (action === 'close') out = await ordersSvc.closeOrder(orderId, admin.name);
  else if (action === 'cancel') out = await ordersSvc.cancelOrder(orderId, admin.name, { reason: body.reason || null });
  // Complete-edit fix (A4): itemAllocation now actually reaches refundOrder.
  else if (action === 'refund') out = await ordersSvc.refundOrder(orderId, admin.name, { scope: body.scope, amountRs: body.amountRs, itemAllocation: body.itemAllocation, providerRef: body.providerRef });
  // Complete-edit additions (owner controls):
  else if (action === 'vendor_confirm') out = await ordersSvc.vendorConfirm(orderId, admin.name);
  else if (action === 'address_edit') out = await ordersSvc.editOrderAddress(orderId, admin.name, { address: body.address, pincode: body.pincode, phone: body.phone });
  else if (action === 'undo_confirm') out = await ordersSvc.undoConfirm(orderId, admin.name);
  else if (action === 'step_back') out = await ordersSvc.stepBackFulfilment(orderId, admin.name, { reason: body.reason || null });
  else if (action === 'tracking_edit') out = await ordersSvc.editTracking(orderId, admin.name, { carrier: body.carrier, trackingRef: body.trackingRef });
  else if (action === 'replacement') out = await ordersSvc.createReplacement(orderId, admin.name);
  else if (action === 'refund_mark_sent') out = await ordersSvc.markRefundSent(body.refundId, admin.name, { providerRef: body.providerRef, failed: !!body.failed });
  else { const e = new Error('Unknown action: ' + action); e.code = 'VALIDATION'; throw e; }
  await query("INSERT INTO audit_log (actor_type, actor_id, actor_name, action, entity, entity_id, new_value) VALUES ('admin',$1,$2,$3,'orders',$4,$5)",
    [admin.id, admin.name, 'order.' + action, orderId, JSON.stringify({ action, toState: body.toState || null })]);
  return out;
}

// ---------------- Catalogue & inventory ----------------
async function listProducts(f = {}) {
  const where = [], params = [];
  if (f.publication) { params.push(f.publication); where.push(`p.publication_status = $${params.length}`); }
  if (f.availability) { params.push(f.availability); where.push(`p.availability_status = $${params.length}`); }
  if (f.q) { params.push('%' + f.q + '%'); where.push(`(p.creative_name ILIKE $${params.length} OR p.sku ILIKE $${params.length})`); }
  const rows = (await query(
    `SELECT p.*, i.on_hand, i.reserved, i.damaged, i.available, i.low_stock_threshold, c.name AS category, c.slug AS category_slug
       FROM products p LEFT JOIN inventory i ON i.sku = p.sku LEFT JOIN categories c ON c.id = p.category_id
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY p.public_pid`, params)).rows;
  return rows.map(p => ({ ...p, price: rs(p.price_paise) }));
}

async function productDetail(id) {
  const p = (await query('SELECT p.*, i.on_hand, i.reserved, i.damaged, i.available, i.low_stock_threshold FROM products p LEFT JOIN inventory i ON i.sku = p.sku WHERE p.id = $1', [id])).rows[0];
  if (!p) { const e = new Error('Product not found.'); e.status = 404; throw e; }
  const images = (await query('SELECT * FROM product_images WHERE product_id = $1 ORDER BY slot', [id])).rows;
  const log = (await query("SELECT actor_name, action, old_value, new_value, created_at FROM audit_log WHERE entity = 'products' AND entity_id = $1 ORDER BY created_at DESC LIMIT 100", [id])).rows;
  return { product: p, images, change_log: log };
}

const CONTROL_FIELDS = {
  publication_status: { roles: 'productPublish', values: ['draft', 'under_review', 'published', 'hidden'] },
  availability_status: { roles: 'productAvail', values: ['in_stock', 'out_of_stock', 'temp_unavailable'] },
  image_approval: { roles: 'productPublish', values: ['pending_review', 'approved'] },
};
async function updateProductControls(admin, productId, changes) {
  return withTx(async (client) => {
    const p = (await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [productId])).rows[0];
    if (!p) { const e = new Error('Product not found.'); e.status = 404; throw e; }
    const applied = {};
    for (const [field, value] of Object.entries(changes || {})) {
      const spec = CONTROL_FIELDS[field];
      if (!spec) { const e = new Error('Not a control field: ' + field); e.code = 'VALIDATION'; throw e; }
      deny(admin, ROLES[spec.roles]);
      if (!spec.values.includes(value)) { const e = new Error(`Invalid value for ${field}: ${value}`); e.code = 'VALIDATION'; throw e; }
      if (p[field] === value) continue;
      await client.query(`UPDATE products SET ${field} = $2, updated_at = now() WHERE id = $1`, [productId, value]);
      await auditRow(client, admin, 'product.' + field, 'products', productId, { [field]: p[field] }, { [field]: value });
      applied[field] = { from: p[field], to: value };
    }
    return { ok: true, applied };
  });
}

async function updateImageApproval(admin, imageId, officerStatus) {
  deny(admin, ROLES.productPublish);
  if (!['approved', 'pending_review', 'rejected'].includes(officerStatus)) { const e = new Error('Invalid officer status.'); e.code = 'VALIDATION'; throw e; }
  return withTx(async (client) => {
    const im = (await client.query('SELECT * FROM product_images WHERE id = $1 FOR UPDATE', [imageId])).rows[0];
    if (!im) { const e = new Error('Image not found.'); e.status = 404; throw e; }
    await client.query('UPDATE product_images SET officer_status = $2 WHERE id = $1', [imageId, officerStatus]);
    await auditRow(client, admin, 'product_image.officer_status', 'products', im.product_id, { image: imageId, officer_status: im.officer_status }, { image: imageId, officer_status: officerStatus });
    return { ok: true };
  });
}

async function adjustStock(admin, { sku, kind, qty, reason }) {
  deny(admin, ROLES.stock);
  if (!sku || !reason || !String(reason).trim()) { const e = new Error('A reason is required for every stock change — counts are never edited silently.'); e.code = 'VALIDATION'; throw e; }
  // R11: strict integer quantity — "3abc" / 2.7 no longer truncate silently.
  const q = (typeof qty === 'string' && /^-?\d+$/.test(qty.trim())) ? Number(qty) : qty;
  if (!Number.isInteger(q)) { const e = new Error('Quantity must be a whole number.'); e.code = 'VALIDATION'; throw e; }
  if (!['received', 'damaged', 'adjustment'].includes(kind)) { const e = new Error('kind must be received, damaged or adjustment.'); e.code = 'VALIDATION'; throw e; }
  if ((kind === 'received' || kind === 'damaged') && !(q > 0)) { const e = new Error('Quantity must be positive.'); e.code = 'VALIDATION'; throw e; }
  if (kind === 'adjustment' && q === 0) { const e = new Error('Adjustment quantity cannot be zero.'); e.code = 'VALIDATION'; throw e; }
  return withTx(async (client) => {
    const inv = (await client.query('SELECT * FROM inventory WHERE sku = $1 FOR UPDATE', [sku])).rows[0];
    if (!inv) { const e = new Error('No inventory row for ' + sku); e.status = 404; throw e; }
    if (kind === 'received') await client.query('UPDATE inventory SET on_hand = on_hand + $2 WHERE sku = $1', [sku, q]);
    else if (kind === 'damaged') {
      const u = await client.query('UPDATE inventory SET damaged = damaged + $2 WHERE sku = $1 AND on_hand - reserved - damaged >= $2', [sku, q]);
      if (!u.rowCount) { const e = new Error('Not enough available pieces to mark damaged.'); e.code = 'VALIDATION'; throw e; }
    } else {
      const u = await client.query('UPDATE inventory SET on_hand = on_hand + $2 WHERE sku = $1 AND on_hand + $2 - reserved - damaged >= 0 AND on_hand + $2 >= 0', [sku, q]);
      if (!u.rowCount) { const e = new Error('That adjustment would make the count invalid.'); e.code = 'VALIDATION'; throw e; }
    }
    const mv = (await client.query('INSERT INTO stock_movements (sku, type, qty_delta, actor, reason) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [sku, kind, q, admin.name, String(reason).trim()])).rows[0];
    const after = (await client.query('SELECT * FROM inventory WHERE sku = $1', [sku])).rows[0];
    return { ok: true, movement: mv, inventory: after };
  });
}

async function setThreshold(admin, { sku, threshold }) {
  deny(admin, ROLES.stock);
  const t = parseInt(threshold, 10);
  if (!(t >= 0)) { const e = new Error('Threshold must be 0 or more.'); e.code = 'VALIDATION'; throw e; }
  return withTx(async (client) => {
    const inv = (await client.query('SELECT * FROM inventory WHERE sku = $1 FOR UPDATE', [sku])).rows[0];
    if (!inv) { const e = new Error('No inventory row for ' + sku); e.status = 404; throw e; }
    await client.query('UPDATE inventory SET low_stock_threshold = $2 WHERE sku = $1', [sku, t]);
    await auditRow(client, admin, 'inventory.low_stock_threshold', 'products', sku, { threshold: inv.low_stock_threshold }, { threshold: t });
    return { ok: true };
  });
}

// ---------------- Customers ----------------
async function listCustomers(f = {}) {
  const params = [];
  let where = '';
  if (f.q) { params.push('%' + f.q + '%'); where = 'WHERE c.phone ILIKE $1 OR c.name ILIKE $1'; }
  const rows = (await query(
    `SELECT c.*, (SELECT COUNT(*)::int FROM orders o WHERE o.customer_id = c.id) AS orders_count,
            COALESCE((SELECT available_points FROM points_balances pb WHERE pb.customer_id = c.id),0) AS available_points,
            COALESCE((SELECT locked_points FROM points_balances pb WHERE pb.customer_id = c.id),0) AS locked_points
       FROM customers c ${where} ORDER BY c.created_at DESC LIMIT 200`, params)).rows;
  return rows;
}
async function customerDetail(id) {
  const c = (await query('SELECT * FROM customers WHERE id = $1', [id])).rows[0];
  if (!c) { const e = new Error('Customer not found.'); e.status = 404; throw e; }
  const [ords, ledger, addrs, refs, creator] = await Promise.all([
    query('SELECT order_number, total_paise, status_order, status_payment, status_fulfilment, created_at FROM orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 50', [id]),
    query('SELECT * FROM points_ledger WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 100', [id]),
    query('SELECT * FROM customer_addresses WHERE customer_id = $1', [id]),
    query('SELECT * FROM referrals WHERE referrer_customer_id = $1 OR referee_customer_id = $1 ORDER BY created_at DESC', [id]),
    query('SELECT * FROM creators WHERE customer_id = $1', [id]),
  ]);
  const code = (await query('SELECT code FROM referral_codes WHERE customer_id = $1', [id])).rows[0];
  return { customer: c, orders: ords.rows, points_ledger: ledger.rows, addresses: addrs.rows,
           referrals: refs.rows, referral_code: code ? code.code : null, creator: creator.rows[0] || null };
}

// ---------------- Points & offers ----------------
async function offersOverview() {
  const config = await getConfig();
  const liability = await pointsLib.outstandingLiability();
  const win = await ordersSvc.rollingWindow({ query }, false).catch(() => ({ sumG: 0, sumO: 0, count: 0 }));
  const recent = (await query('SELECT * FROM offers_ledger ORDER BY created_at DESC LIMIT 20')).rows;
  // Phase-3 admin: coupon performance — redemptions + rupees given per
  // coupon, counted from the offers ledger (the same rows checkout wrote).
  const couponStats = (await query(
    `SELECT components->>'coupon_code' AS code, COUNT(*)::int AS redemptions,
            COALESCE(SUM((components->>'coupon')::numeric),0)::bigint AS discount_rs,
            MAX(created_at) AS last_used_at
       FROM offers_ledger
      WHERE components->>'coupon_code' IS NOT NULL AND COALESCE((components->>'coupon')::numeric,0) > 0
      GROUP BY components->>'coupon_code' ORDER BY redemptions DESC, code`)).rows;
  return {
    config_version: config.version,
    caps: config.offers_caps, points: config.points,
    liability: { points: liability, rs: liability, pause_line_rs: (config.points && config.points.liability_pause_rs) ?? 1000, over_line: liability > ((config.points && config.points.liability_pause_rs) ?? 1000) },
    rolling5: { window_orders: win.count, sumG_rs: win.sumG, sumO_rs: win.sumO, ratio: win.sumG ? +(win.sumO / win.sumG).toFixed(4) : 0, rule: 'total offer value <= 5% of goods over the rolling window (last 10 completed orders incl. candidate)' },
    pauses: await opsState.getAllPauses(),
    recent_offers: recent,
    coupon_stats: couponStats,
  };
}
async function setPauseSwitch(admin, { key, paused, reason } = {}) {
  deny(admin, ROLES.pauses);
  // R19 fix: a malformed body used to fall through to setPause's plain
  // Error -> generic 500. Bad input is a 400 with a real reason.
  const bad = (msg) => { const e = new Error(msg); e.code = 'VALIDATION'; throw e; };
  if (!opsState.KEYS.includes(key)) bad('Unknown pause switch. Use one of: ' + opsState.KEYS.join(', ') + '.');
  if (typeof paused !== 'boolean') bad('paused must be true or false.');
  if (reason != null && typeof reason !== 'string') bad('reason must be text.');
  return withTx(async (client) => {
    const v = await opsState.setPause(client, key, paused, admin.name, reason, false);
    await auditRow(client, admin, 'offers.pause.' + key, 'ops_state', key, null, v);
    return { ok: true, value: v };
  });
}

// ---------------- Creators ----------------
async function listCreators() {
  const rows = (await query(
    `SELECT cr.*, c.name AS customer_name, c.phone FROM creators cr JOIN customers c ON c.id = cr.customer_id ORDER BY cr.created_at DESC`)).rows;
  const comm = (await query(
    `SELECT cl.*, o.order_number FROM commission_ledger cl JOIN orders o ON o.id = cl.order_id ORDER BY cl.created_at DESC LIMIT 100`)).rows;
  return { creators: rows, commission: comm.map(x => ({ ...x, amount: rs(x.amount_paise), eligible_revenue: rs(x.eligible_revenue_paise) })),
           note: 'Commission is 6% PENDING founder financial approval — rows accrue as pending_approval only. There is deliberately NO payout path.' };
}
async function setCreatorStatus(admin, { creatorId, status }) {
  deny(admin, ROLES.creators);
  if (!['approved', 'rejected', 'suspended', 'applied'].includes(status)) { const e = new Error('Invalid creator status.'); e.code = 'VALIDATION'; throw e; }
  return withTx(async (client) => {
    const cr = (await client.query('SELECT * FROM creators WHERE id = $1 FOR UPDATE', [creatorId])).rows[0];
    if (!cr) { const e = new Error('Creator application not found.'); e.status = 404; throw e; }
    await client.query('UPDATE creators SET status = $2 WHERE id = $1', [creatorId, status]);
    await auditRow(client, admin, 'creator.status', 'creators', creatorId, { status: cr.status }, { status });
    return { ok: true };
  });
}

// ---------------- WhatsApp ----------------
async function whatsappOverview() {
  const cfg = (await query('SELECT * FROM whatsapp_config LIMIT 1')).rows[0] || {};
  const templates = (await query('SELECT * FROM wa_templates ORDER BY category, name')).rows;
  const optins = (await query('SELECT purpose, status, COUNT(*)::int AS n FROM wa_optins GROUP BY purpose, status ORDER BY purpose, status')).rows;
  const jobCounts = (await query('SELECT status, COUNT(*)::int AS n FROM message_jobs GROUP BY status ORDER BY status')).rows;
  const recent = (await query('SELECT id, kind, recipient, template_name, status, attempts, created_at FROM message_jobs ORDER BY created_at DESC LIMIT 25')).rows;
  return {
    config: { waba_id: cfg.waba_id || null, phone_number_id: cfg.phone_number_id || null, display_number: cfg.display_number || null,
              env: { access_token_set: !!process.env.WHATSAPP_ACCESS_TOKEN, app_secret_set: !!process.env.WHATSAPP_APP_SECRET,
                     verify_token_set: !!process.env.WA_VERIFY_TOKEN, seller_number_set: !!process.env.WHATSAPP_NUMBER } },
    sending: 'INERT — no sends happen until the founder completes Meta onboarding and the env secrets exist. Jobs are queued by orders and reconciled by webhooks only.',
    templates, optins, job_counts: jobCounts, recent_jobs: recent,
  };
}

// ---------------- Settings: business_config versions ----------------
async function listConfigVersions() {
  const rows = (await query('SELECT version, effective_from, founder_decision_ref, is_active, created_at FROM business_config ORDER BY created_at DESC')).rows;
  // Return the RAW stored config (never the env-overridden runtime view), so a
  // clone-and-save round trip can never bake a test/deploy override into history.
  const raw = (await query('SELECT version, config FROM business_config WHERE is_active = true LIMIT 1')).rows[0];
  return { versions: rows, active_version: raw.version, active_config: { version: raw.version, ...raw.config } };
}
async function createConfigVersion(admin, { config, founder_decision_ref }) {
  deny(admin, ROLES.configVersion);
  if (!founder_decision_ref || !String(founder_decision_ref).trim()) {
    const e = new Error('A founder-decision reference is required — rules never change without the founder\'s recorded decision.'); e.code = 'VALIDATION'; throw e;
  }
  if (!config || typeof config !== 'object') { const e = new Error('config object is required.'); e.code = 'VALIDATION'; throw e; }
  const clean = JSON.parse(JSON.stringify(config));
  delete clean.version;   // the version lives on the ROW, never inside the config body
  if (!['LOCKED_CARD', 'FLAT_PER_ORDER'].includes(clean.shipping_rule)) {
    const e = new Error('config.shipping_rule must be LOCKED_CARD or FLAT_PER_ORDER.'); e.code = 'VALIDATION'; throw e;
  }
  for (const k of ['set_of_3', 'set_of_4', 'set_of_5']) {
    if (!clean.bundles || !(Number(clean.bundles[k] && clean.bundles[k].price) > 0)) { const e = new Error('config.bundles.' + k + '.price must be a positive number.'); e.code = 'VALIDATION'; throw e; }
    if (Number(clean.bundles[k].price) > MAX_PRICE_RS) { const e = new Error('config.bundles.' + k + '.price cannot be more than Rs ' + MAX_PRICE_RS + '.'); e.code = 'VALIDATION'; throw e; }
  }
  // Complete-edit fix (B-17): FULL shape validation. Before, a config missing
  // single_pot/delivery/offers_caps activated happily and then crashed every
  // price and order call store-wide. Every key the pricing path reads is now
  // checked before the version can go live.
  const bad = (msg) => { const e = new Error(msg); e.code = 'VALIDATION'; throw e; };
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  if (!clean.single_pot || !clean.single_pot.regular || !(num(clean.single_pot.regular.selling_price) && clean.single_pot.regular.selling_price > 0))
    bad('config.single_pot.regular.selling_price must be a positive number.');
  if (clean.single_pot.regular.selling_price > MAX_PRICE_RS)
    bad('config.single_pot.regular.selling_price cannot be more than Rs ' + MAX_PRICE_RS + '.');
  if (!clean.delivery || !clean.delivery.local_delivery || !(num(clean.delivery.local_delivery.shipping) && clean.delivery.local_delivery.shipping >= 0))
    bad('config.delivery.local_delivery.shipping must be a number (0 or more).');
  if (!clean.delivery.pan_india_shipped || !(num(clean.delivery.pan_india_shipped.shipping) && clean.delivery.pan_india_shipped.shipping >= 0))
    bad('config.delivery.pan_india_shipped.shipping must be a number (0 or more).');
  if (!clean.offers_caps) bad('config.offers_caps is required.');
  for (const k of ['points_min_goods_to_redeem', 'set_of_3_offer_cap_rs', 'set_of_5_offer_cap_rs', 'single_offer_cap_rs'])
    if (!num(clean.offers_caps[k]) || clean.offers_caps[k] < 0) bad('config.offers_caps.' + k + ' must be a number (0 or more).');
  if (clean.offers_caps.set_of_4_offer_cap_rs != null && (!num(clean.offers_caps.set_of_4_offer_cap_rs) || clean.offers_caps.set_of_4_offer_cap_rs < 0))
    bad('config.offers_caps.set_of_4_offer_cap_rs must be a number (0 or more) or null.');
  if (clean.points != null) {
    if (typeof clean.points !== 'object') bad('config.points must be an object.');
    for (const k of ['earn_per_pot', 'earn_max_per_order', 'expire_days', 'checkin_per_day', 'streak_bonus', 'checkin_monthly_cap', 'checkin_expire_days', 'liability_pause_rs', 'referral_reward_points', 'referral_max_paid'])
      if (clean.points[k] != null && (!num(clean.points[k]) || clean.points[k] < 0)) bad('config.points.' + k + ' must be a number (0 or more).');
  }
  if (clean.stock_mode != null && !['vendor', 'counted'].includes(clean.stock_mode)) bad('config.stock_mode must be vendor or counted.');
  const out = await withTx(async (client) => {
    const n = (await client.query('SELECT COALESCE(MAX((regexp_replace(version, \'\\D\', \'\', \'g\'))::int), 0) AS m FROM business_config')).rows[0].m;
    const version = 'v' + (Number(n) + 1);
    await client.query('UPDATE business_config SET is_active = false WHERE is_active = true');
    await client.query('INSERT INTO business_config (version, config, founder_decision_ref, is_active) VALUES ($1,$2,$3,true)',
      [version, JSON.stringify(clean), String(founder_decision_ref).trim()]);
    for (const [code, b] of [['SET3', clean.bundles.set_of_3], ['SET4', clean.bundles.set_of_4], ['SET5', clean.bundles.set_of_5]])
      await client.query('INSERT INTO bundles (code, price_paise, seed_packets) VALUES ($1,$2,$3) ON CONFLICT (code) DO UPDATE SET price_paise = EXCLUDED.price_paise, seed_packets = EXCLUDED.seed_packets',
        [code, b.price * 100, code === 'SET5' ? 1 : 0]);
    await auditRow(client, admin, 'config.new_version', 'business_config', version, null, { founder_decision_ref, shipping_rule: clean.shipping_rule });
    return { ok: true, version };
  });
  // Complete-edit fix (B-17): clear the cache AFTER the transaction commits,
  // so no concurrent request can re-cache the old config mid-commit.
  clearCache();
  return out;
}

// Rollback (O8): re-activate an old version's CONTENT as a brand-new version
// (history stays append-only; the founder-decision reference is still required).
async function rollbackConfig(admin, { version, founder_decision_ref }) {
  deny(admin, ROLES.configVersion);
  const row = (await query('SELECT config FROM business_config WHERE version = $1', [version])).rows[0];
  if (!row) { const e = new Error('Config version not found: ' + version); e.status = 404; throw e; }
  return createConfigVersion(admin, { config: row.config, founder_decision_ref: founder_decision_ref || ('rollback to ' + version) });
}

// ---------------- Complete-edit additions: owner controls ----------------

// Per-pot price edit (A1). Owner-only, reason compulsory, MRP stays equal to
// the selling price (the no-fake-MRP rule), every change audited.
async function updateProductPrice(admin, productId, { priceRs, reason }) {
  deny(admin, ROLES.configVersion);
  const price = Math.round(Number(priceRs));
  if (!(price > 0)) { const e = new Error('Price must be a positive whole-rupee amount.'); e.code = 'VALIDATION'; throw e; }
  if (price > MAX_PRICE_RS) { const e = new Error('Price cannot be more than Rs ' + MAX_PRICE_RS.toLocaleString('en-IN') + ' for one pot. Please check the amount.'); e.code = 'VALIDATION'; throw e; }
  if (!reason || !String(reason).trim()) { const e = new Error('A reason (founder decision reference) is required for every price change.'); e.code = 'VALIDATION'; throw e; }
  return withTx(async (client) => {
    const p = (await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [productId])).rows[0];
    if (!p) { const e = new Error('Product not found.'); e.status = 404; throw e; }
    await client.query('UPDATE products SET price_paise = $2, mrp_paise = $2, updated_at = now() WHERE id = $1', [productId, price * 100]);
    await auditRow(client, admin, 'product.price', 'products', productId,
      { price_paise: Number(p.price_paise) }, { price_paise: price * 100, reason: String(reason).trim() });
    return { ok: true, price: rs(price * 100) };
  });
}

const SPACES_8 = ['living', 'balcony', 'bedroom', 'desk', 'shelf', 'dining', 'gifting', 'bathroom'];
// Product add (A2). New products start as DRAFT — the owner publishes when
// photos and details are ready. SKU/pid/slug are generated server-side.
async function createProduct(admin, body) {
  deny(admin, ROLES.productPublish);
  const name = String(body.name || '').trim();
  const price = Math.round(Number(body.priceRs));
  if (name.length < 2) { const e = new Error('Product name is required.'); e.code = 'VALIDATION'; throw e; }
  if (!(price > 0)) { const e = new Error('Price must be a positive whole-rupee amount.'); e.code = 'VALIDATION'; throw e; }
  if (price > MAX_PRICE_RS) { const e = new Error('Price cannot be more than Rs ' + MAX_PRICE_RS.toLocaleString('en-IN') + ' for one pot. Please check the amount.'); e.code = 'VALIDATION'; throw e; }
  const spaces = (Array.isArray(body.spaces) ? body.spaces : []).filter(s => SPACES_8.includes(s));
  return withTx(async (client) => {
    const maxPid = (await client.query("SELECT COALESCE(MAX((regexp_replace(public_pid, '\\D', '', 'g'))::int), 0) AS m FROM products")).rows[0].m;
    const pid = 'p' + String(Number(maxPid) + 1).padStart(3, '0');
    const modelId = 'NEW' + Date.now().toString(36).toUpperCase();
    const sku = 'AAN-' + modelId;
    let slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'pot';
    const slugTaken = (await client.query('SELECT 1 FROM products WHERE slug = $1', [slug])).rows.length;
    if (slugTaken) slug = slug + '-' + pid;
    let categoryId = null;
    if (body.categorySlug) {
      const c = (await client.query('SELECT id FROM categories WHERE slug = $1', [body.categorySlug])).rows[0];
      if (c) categoryId = c.id;
    }
    // R8 fix (owner major): the UI sends sizePrinted + kind — honour both.
    // kind was hard-coded 'pot' (a vase always became a pot) and the typed
    // size was dropped because only sizeDisplay was read.
    const sizePrinted = String(body.sizePrinted || '').trim();
    const fmtSize = (s) => s.replace(/^SIZE-?/i, '').replace(/\s*[*x]\s*/gi, ' × ').replace(/\bCM\b/gi, 'cm').trim();
    const sizeDisplay = String(body.sizeDisplay || '').trim() || (sizePrinted ? fmtSize(sizePrinted) : '');
    const kind = body.kind === 'vase' ? 'vase' : 'pot';
    const row = (await client.query(
      `INSERT INTO products (sku, public_pid, slug, model_id, variant, creative_name, name_hi, price_paise, mrp_paise,
         per_set, size_printed, size_display, colour_text, colour_hi, description, description_hi,
         included_text, not_included_text, not_included_hi, publication_status, availability_status,
         image_approval, set_eligible_base, category_id, spaces, subtitle_en, subtitle_hi, use_line, use_line_hi, kind)
       VALUES ($1,$2,$3,$4,'',$5,$6,$7,$7,false,$8,$9,$10,$11,$12,$13,$14,$15,$16,'draft','in_stock','pending_review',$17,$18,$19,$20,$21,$22,$23,$24) RETURNING *`,
      [sku, pid, slug, modelId, name, body.nameHi || null, price * 100,
       sizePrinted || sizeDisplay || '—', sizeDisplay || null, body.colour || null, body.colourHi || null,
       body.description || null, body.descriptionHi || null,
       '1 terracotta pot',
       'Plant, soil, saucer, stand and tray are not included unless stated for this product.',
       'पौधा, मिट्टी, तश्तरी, स्टैंड और ट्रे शामिल नहीं हैं, जब तक इस उत्पाद के लिए अलग से न कहा गया हो।',
       price === ((await getConfig()).single_pot.regular.selling_price), categoryId,
       JSON.stringify(spaces), body.subtitle || null, body.subtitleHi || null,
       body.useLine || null, body.useLineHi || null, kind])).rows[0];
    await client.query('INSERT INTO inventory (sku) VALUES ($1) ON CONFLICT (sku) DO NOTHING', [sku]);
    await auditRow(client, admin, 'product.create', 'products', row.id, null, { sku, pid, slug, name, price_paise: price * 100 });
    return { ok: true, product: { ...row, price: rs(row.price_paise) } };
  });
}

// Product photo add (A6): either a deployed file path (fileRef) or an uploaded
// photo (dataUrl, stored in admin_uploads and served via /api/v2/img/:id).
// New photos start as pending_review — invisible until approved.
async function addProductImage(admin, productId, { slot, label, fileRef, dataUrl }) {
  deny(admin, ROLES.productPublish);
  return withTx(async (client) => {
    const p = (await client.query('SELECT id FROM products WHERE id = $1', [productId])).rows[0];
    if (!p) { const e = new Error('Product not found.'); e.status = 404; throw e; }
    let ref = String(fileRef || '').trim();
    // R17 fix (BugHunter LOW): fileRef allowlist. Before, any string was
    // stored — including "javascript:..." (inert inside <img src>, but a
    // stored dangerous-scheme ref has no business in the catalogue).
    // Allowed: site paths (/img/...), plain relative paths, http(s) URLs.
    if (ref) {
      const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(ref);
      const okRef = !/[\s\\]/.test(ref) && !ref.startsWith('//')
        && (!scheme || /^https?$/i.test(scheme[1]));
      if (!okRef) { const e = new Error('Photo path must be a site path (like /img/...) or an http/https link.'); e.code = 'VALIDATION'; throw e; }
    }
    if (dataUrl) {
      if (!/^data:image\/(png|jpeg|webp);base64,/.test(dataUrl) || dataUrl.length > 8 * 1024 * 1024) {
        const e = new Error('Please upload a photo (PNG/JPG/WebP, up to ~6 MB).'); e.code = 'VALIDATION'; throw e;
      }
      // R17 hardening: whole-file check (type match + clean format end +
      // no script markers) — polyglot uploads no longer pass.
      if (!checkImageDataUrl(dataUrl).ok) { const e = new Error('That file is not a real photo (PNG/JPG/WebP).'); e.code = 'VALIDATION'; throw e; }
      const up = (await client.query('INSERT INTO admin_uploads (data_url, created_by) VALUES ($1,$2) RETURNING id', [dataUrl, admin.name])).rows[0];
      ref = '/api/v2/img/' + up.id;
    }
    if (!ref) { const e = new Error('A photo (upload or file path) is required.'); e.code = 'VALIDATION'; throw e; }
    // R8 fix: the DB allows one CURRENT photo per (product, slot) and the UI
    // always sent slot 'gallery' — the second photo crashed on the unique
    // index. Pick the first free slot (gallery, gallery-2, gallery-3, ...)
    // so adding photos never collides.
    let s = String(slot || 'gallery').trim() || 'gallery';
    const taken = new Set((await client.query(
      'SELECT slot FROM product_images WHERE product_id = $1 AND is_current = true', [productId])).rows.map(r => r.slot));
    if (taken.has(s)) { let n = 2; while (taken.has(`${s}-${n}`)) n++; s = `${s}-${n}`; }
    const ord = (await client.query('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM product_images WHERE product_id = $1', [productId])).rows[0].n;
    const row = (await client.query(
      `INSERT INTO product_images (product_id, slot, file_ref, label, sort_order, render_label, officer_status)
       VALUES ($1,$2,$3,$4,$5,true,'pending_review') RETURNING *`,
      [productId, s, ref, label || '', Number(ord)])).rows[0];
    await auditRow(client, admin, 'product_image.add', 'products', productId, null, { image: row.id, slot: s, file_ref: ref });
    return { ok: true, image: row };
  });
}

// Manual points correction (A5): reason compulsory, audited, ledger-append only.
async function adjustPoints(admin, customerId, { points, reason }) {
  deny(admin, ROLES.pauses);
  const pts = Math.round(Number(points));
  if (!pts || Math.abs(pts) > 10000) { const e = new Error('Points must be a non-zero amount (max 10,000).'); e.code = 'VALIDATION'; throw e; }
  if (!reason || !String(reason).trim()) { const e = new Error('A reason is required for every points correction.'); e.code = 'VALIDATION'; throw e; }
  return withTx(async (client) => {
    const c = (await client.query('SELECT id FROM customers WHERE id = $1', [customerId])).rows[0];
    if (!c) { const e = new Error('Customer not found.'); e.status = 404; throw e; }
    const config = await getConfig();
    const expireDays = (config.points && config.points.expire_days) || 45;
    const row = (await client.query(
      `INSERT INTO points_ledger (customer_id, type, points, expires_at, status)
       VALUES ($1,'adjust',$2, CASE WHEN $2 > 0 THEN now() + ($3 || ' days')::interval ELSE NULL END, 'available') RETURNING *`,
      [customerId, pts, String(expireDays)])).rows[0];
    await auditRow(client, admin, 'points.adjust', 'customers', customerId, null, { points: pts, reason: String(reason).trim(), ledger_id: row.id });
    const red = await pointsLib.redeemablePoints(client, customerId);
    return { ok: true, redeemable: red.redeemable, available: red.buckets.available };
  });
}

// Site settings (mascot name/greetings + seller & grievance details the
// founder fills in). Stored in ops_state; the public subset is served to the
// storefront so footer/legal pages can show real details once provided.
const SITE_SETTING_KEYS = ['mascot_name', 'mascot_greeting_en', 'mascot_greeting_hi',
  'seller_name', 'seller_address', 'seller_gstin', 'grievance_name', 'grievance_email', 'grievance_phone',
  // Phase-3 legal settings-ready fields (founder fills when details arrive;
  // empty = the row/block simply does not appear — never a placeholder):
  // Legal Metrology listing declarations + delivery timeline + return address.
  'country_of_origin', 'marketed_by', 'manufactured_by', 'consumer_care',
  'delivery_days_pickup', 'delivery_days_local', 'delivery_days_india', 'return_address'];
async function getSiteSettings() {
  const r = (await query("SELECT value FROM ops_state WHERE key = 'site_settings'")).rows[0];
  const v = (r && r.value) || {};
  const out = {};
  for (const k of SITE_SETTING_KEYS) out[k] = v[k] || '';
  return out;
}
async function setSiteSettings(admin, body) {
  deny(admin, ROLES.configVersion);
  const current = await getSiteSettings();
  const next = { ...current };
  for (const k of SITE_SETTING_KEYS) if (body && body[k] != null) next[k] = String(body[k]).trim().slice(0, 500);
  await query(
    `INSERT INTO ops_state (key, value, updated_by, updated_at) VALUES ('site_settings',$1,$2,now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [JSON.stringify(next), admin.name]);
  await query("INSERT INTO audit_log (actor_type, actor_id, actor_name, action, entity, entity_id, new_value) VALUES ('admin',$1,$2,'site_settings.update','ops_state','site_settings',$3)",
    [admin.id, admin.name, JSON.stringify(next)]);
  return { ok: true, settings: next };
}

// Support tickets (S4/L2): the returns page promises a reference number —
// this is the system behind it.
async function listTickets() {
  const rows = (await query(
    `SELECT t.*, o.order_number, c.name AS customer_name, c.phone
       FROM support_tickets t LEFT JOIN orders o ON o.id = t.order_id LEFT JOIN customers c ON c.id = t.customer_id
      ORDER BY t.created_at DESC LIMIT 100`)).rows;
  return rows;
}
async function updateTicket(admin, ticketId, { status, decision, resolution }) {
  deny(admin, ROLES.orderAction);
  return withTx(async (client) => {
    const t = (await client.query('SELECT * FROM support_tickets WHERE id = $1 FOR UPDATE', [ticketId])).rows[0];
    if (!t) { const e = new Error('Ticket not found.'); e.status = 404; throw e; }
    if (status && !['open', 'in_progress', 'resolved', 'closed'].includes(status)) { const e = new Error('Invalid ticket status.'); e.code = 'VALIDATION'; throw e; }
    if (decision && !['replacement', 'refund', 'exchange', 'rejected_with_reason'].includes(decision)) { const e = new Error('Invalid decision.'); e.code = 'VALIDATION'; throw e; }
    await client.query('UPDATE support_tickets SET status = COALESCE($2, status), decision = COALESCE($3, decision), resolution = COALESCE($4, resolution) WHERE id = $1',
      [ticketId, status || null, decision || null, resolution || null]);
    await auditRow(client, admin, 'ticket.update', 'support_tickets', ticketId, { status: t.status }, { status: status || t.status, decision: decision || t.decision });
    return { ok: true };
  });
}

// ---------------- Coupons (R19 fix: admin create/edit raasta) ----------------
// Before this, coupons could only be made by direct DB insert — the owner
// had no way to create or edit one. Customer-side coupon maths already
// existed (orders.js computeOfferResult); this is the missing admin side.
// Role: the pauses group (owner, super_admin, operations, finance) —
// coupons are offers, same desk as the pause switches.
function couponBad(msg) { const e = new Error(msg); e.code = 'VALIDATION'; throw e; }
function couponRowOut(r) {
  return {
    id: r.id, code: r.code,
    discount_rs: r.discount_paise != null ? Number(r.discount_paise) / 100 : null,
    discount_percent: r.discount_percent != null ? Number(r.discount_percent) : null,
    min_goods_rs: Number(r.min_goods_paise) / 100,
    starts_at: r.starts_at, ends_at: r.ends_at,
    usage_cap: r.usage_cap, used_count: r.used_count, active: r.active,
    created_at: r.created_at,
  };
}
function cleanCouponInput(body, { partial = false } = {}) {
  const out = {};
  const has = (k) => body[k] !== undefined;
  if (!partial || has('code')) {
    const code = String(body.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9_-]{2,23}$/.test(code)) couponBad('Coupon code must be 3-24 characters: letters, numbers, - or _.');
    out.code = code;
  }
  if (!partial || has('discountRs') || has('discountPercent')) {
    const hasRs = body.discountRs != null && body.discountRs !== '';
    const hasPct = body.discountPercent != null && body.discountPercent !== '';
    if (hasRs === hasPct) couponBad('Give exactly one discount: a flat Rs amount OR a percent.');
    if (hasRs) {
      const rs = Number(body.discountRs);
      if (!Number.isFinite(rs) || rs <= 0 || rs > MAX_PRICE_RS) couponBad('Flat discount must be between Rs 1 and Rs ' + MAX_PRICE_RS + '.');
      out.discount_paise = Math.round(rs * 100); out.discount_percent = null;
    } else {
      const pct = Number(body.discountPercent);
      if (!Number.isFinite(pct) || pct <= 0 || pct > 100) couponBad('Percent discount must be between 1 and 100.');
      out.discount_percent = pct; out.discount_paise = null;
    }
  }
  if (!partial || has('minGoodsRs')) {
    const mg = body.minGoodsRs == null || body.minGoodsRs === '' ? 0 : Number(body.minGoodsRs);
    if (!Number.isFinite(mg) || mg < 0 || mg > MAX_PRICE_RS * 10) couponBad('Minimum goods amount must be Rs 0 or more.');
    out.min_goods_paise = Math.round(mg * 100);
  }
  if (!partial || has('usageCap')) {
    if (body.usageCap == null || body.usageCap === '') out.usage_cap = null;
    else {
      const cap = Number(body.usageCap);
      if (!Number.isInteger(cap) || cap < 1) couponBad('Usage cap must be a whole number of 1 or more, or empty for no cap.');
      out.usage_cap = cap;
    }
  }
  for (const [k, col] of [['startsAt', 'starts_at'], ['endsAt', 'ends_at']]) {
    if (!partial || has(k)) {
      if (body[k] == null || body[k] === '') out[col] = null;
      else {
        const d = new Date(body[k]);
        if (isNaN(d.getTime())) couponBad(k + ' must be a valid date.');
        out[col] = d.toISOString();
      }
    }
  }
  if (out.starts_at && out.ends_at && new Date(out.ends_at) <= new Date(out.starts_at)) couponBad('End date must be after the start date.');
  if (!partial || has('active')) {
    if (body.active != null && typeof body.active !== 'boolean') couponBad('active must be true or false.');
    out.active = body.active == null ? true : body.active;
  }
  return out;
}
async function listCoupons() {
  const rows = (await query('SELECT * FROM coupons ORDER BY created_at DESC')).rows;
  return { coupons: rows.map(couponRowOut) };
}
async function createCoupon(admin, body = {}) {
  deny(admin, ROLES.pauses);
  const c = cleanCouponInput(body);
  return withTx(async (client) => {
    const dup = (await client.query('SELECT id FROM coupons WHERE code = $1', [c.code])).rows[0];
    if (dup) couponBad('A coupon with code ' + c.code + ' already exists.');
    const r = (await client.query(
      `INSERT INTO coupons (code, discount_paise, discount_percent, min_goods_paise, starts_at, ends_at, usage_cap, active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [c.code, c.discount_paise, c.discount_percent, c.min_goods_paise, c.starts_at, c.ends_at, c.usage_cap, c.active])).rows[0];
    await auditRow(client, admin, 'coupon.create', 'coupons', r.id, null, couponRowOut(r));
    return { ok: true, coupon: couponRowOut(r) };
  });
}
async function updateCoupon(admin, body = {}) {
  deny(admin, ROLES.pauses);
  if (!body.id) couponBad('Coupon id is required.');
  // R20 fix (BugHunter MINOR): a non-UUID id used to reach Postgres and come
  // back as a 500 with SQLSTATE 22P02 in the body. Validate the shape here so
  // the caller gets a clean 400 instead.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(body.id)))
    couponBad('Coupon id is not valid.');
  const c = cleanCouponInput(body, { partial: true });
  delete c.code; // code is the customer-facing key recorded on orders — immutable
  const cols = Object.keys(c);
  if (!cols.length) couponBad('Nothing to update.');
  return withTx(async (client) => {
    const before = (await client.query('SELECT * FROM coupons WHERE id = $1 FOR UPDATE', [body.id])).rows[0];
    if (!before) { const e = new Error('Coupon not found.'); e.status = 404; throw e; }
    const sets = cols.map((col, i) => col + ' = $' + (i + 2)).join(', ');
    const r = (await client.query(`UPDATE coupons SET ${sets} WHERE id = $1 RETURNING *`, [body.id, ...cols.map(k => c[k])])).rows[0];
    await auditRow(client, admin, 'coupon.update', 'coupons', r.id, couponRowOut(before), couponRowOut(r));
    return { ok: true, coupon: couponRowOut(r) };
  });
}

// ---------------- Phase-3 admin tools: audit log, sweep run-now, CSV ----------------
async function listAuditLog(f = {}) {
  const limit = Math.min(200, Math.max(1, parseInt(f.limit, 10) || 50));
  const where = [], params = [];
  if (f.entity) { params.push(String(f.entity).slice(0, 60)); where.push(`entity = $${params.length}`); }
  if (f.action) { params.push('%' + String(f.action).slice(0, 60) + '%'); where.push(`action ILIKE $${params.length}`); }
  params.push(limit);
  const rows = (await query(
    `SELECT id, actor_type, actor_name, action, entity, entity_id, old_value, new_value, created_at
       FROM audit_log ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY created_at DESC, id DESC LIMIT $${params.length}`, params)).rows;
  return { rows, count: rows.length };
}
async function runSweepNow(admin) {
  deny(admin, ROLES.orderAction);
  const sweepers = require('./sweepers');
  const out = await sweepers.runAll({ apply: true });
  await query("INSERT INTO audit_log (actor_type, actor_id, actor_name, action, entity, entity_id, new_value) VALUES ('admin',$1,$2,'sweeper.run','sweepers','manual',$3)",
    [admin.id, admin.name, JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v && v.count])))]);
  return { ok: true, sweepers: out };
}
const csvCell = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
async function exportCsv(kind) {
  if (kind === 'orders') {
    const rows = (await query(
      `SELECT order_number, customer_name_snapshot AS name, phone_snapshot AS phone, fulfilment, pincode,
              goods_paise, shipping_paise, discount_paise, total_paise, seed_packets,
              status_order, status_payment, status_fulfilment, test_mode, created_at
         FROM orders ORDER BY created_at DESC LIMIT 5000`)).rows;
    const head = ['order_number', 'name', 'phone', 'fulfilment', 'pincode', 'goods_rs', 'shipping_rs', 'discount_rs', 'total_rs', 'seed_packets', 'status_order', 'status_payment', 'status_fulfilment', 'test_mode', 'created_at'];
    const lines = [head.join(',')].concat(rows.map(r => [r.order_number, r.name, r.phone, r.fulfilment, r.pincode, Number(r.goods_paise) / 100, Number(r.shipping_paise) / 100, Number(r.discount_paise) / 100, Number(r.total_paise) / 100, r.seed_packets, r.status_order, r.status_payment, r.status_fulfilment, r.test_mode, new Date(r.created_at).toISOString()].map(csvCell).join(',')));
    return { filename: 'aangan-orders.csv', csv: lines.join('\n') };
  }
  if (kind === 'customers') {
    const rows = (await query(
      `SELECT c.name, c.phone, c.email, c.created_at,
              (SELECT COUNT(*)::int FROM orders o WHERE o.customer_id = c.id) AS orders,
              (SELECT COALESCE(SUM(points),0)::int FROM points_ledger pl WHERE pl.customer_id = c.id AND pl.status = 'available') AS points_available
         FROM customers c ORDER BY c.created_at DESC LIMIT 5000`)).rows;
    const head = ['name', 'phone', 'email', 'orders', 'points_available', 'created_at'];
    const lines = [head.join(',')].concat(rows.map(r => [r.name, r.phone, r.email, r.orders, r.points_available, new Date(r.created_at).toISOString()].map(csvCell).join(',')));
    return { filename: 'aangan-customers.csv', csv: lines.join('\n') };
  }
  const e = new Error('Unknown export. Use orders or customers.'); e.code = 'VALIDATION'; throw e;
}

// ---------------- Announcements (Phase-3: 4 admin zones) ----------------
// ONE ops_state row ('announcements') is the single source of truth — the
// storefront never reads a second copy (team-discussion M9). Zones:
//   A bar       — the top strip line (EN+HI, on/off, date range)
//   B poster    — one home-page poster slot after the hero
//   C badges    — per-product card badge the admin writes by hand
//                 (the system itself never claims "Bestseller" etc.)
//   D offer box — one offer note on the product page
// Rules (founder): text only (rendered as text, never HTML — M15),
// empty = hidden, date range auto-hides (M17), no popup / countdown /
// fake discount / fake stock anywhere. Default bar line = the short
// 1-line phone form of the approved line (both promises stay true:
// sets ship free + free replacement first — config + Returns page).
const ANNOUNCE_BAR_DEFAULT_EN = 'Sets of 3+ ship free · Free replacement if broken';
const ANNOUNCE_BAR_DEFAULT_HI = '3+ के सेट मुफ़्त भेजे जाते हैं · टूटा तो मुफ़्त बदली';
function annBad(msg) { const e = new Error(msg); e.code = 'VALIDATION'; throw e; }
function annText(v, max, field) {
  if (v == null) return '';
  if (typeof v !== 'string') annBad(field + ' must be text.');
  // Control characters never reach the storefront; the text is rendered
  // as text (textContent/esc) on every surface, so markup stays inert.
  const s = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (s.length > max) annBad(field + ' is too long (max ' + max + ' characters).');
  return s;
}
function annDate(v, field) {
  if (v == null || v === '') return null;
  const d = new Date(v);
  if (isNaN(d.getTime())) annBad(field + ' must be a valid date.');
  return d.toISOString();
}
function annBool(v, field, dflt) {
  if (v == null) return dflt;
  if (typeof v !== 'boolean') annBad(field + ' must be true or false.');
  return v;
}
function annRef(v, field) {
  const ref = annText(v, 500, field);
  if (!ref) return '';
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(ref);
  const okRef = !/[\s\\]/.test(ref) && !ref.startsWith('//') && (!scheme || /^https?$/i.test(scheme[1]));
  if (!okRef) annBad(field + ' must be a site path (like /img/...) or an http/https link.');
  return ref;
}
function annWindow(zone, field) {
  const starts_at = annDate(zone.starts_at, field + ' start date');
  const ends_at = annDate(zone.ends_at, field + ' end date');
  if (starts_at && ends_at && new Date(ends_at) <= new Date(starts_at)) annBad(field + ': end date must be after the start date.');
  return { starts_at, ends_at };
}
function cleanAnnouncements(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) annBad('Announcements config object is required.');
  const bar = body.bar || {};
  const poster = body.poster || {};
  const offer = body.offer_box || {};
  const badgesIn = body.badges == null ? [] : body.badges;
  if (!Array.isArray(badgesIn)) annBad('badges must be a list.');
  if (badgesIn.length > 50) annBad('At most 50 product badges.');
  const byPid = {};
  for (const b of badgesIn) {
    if (!b || typeof b !== 'object') annBad('Each badge must be an object.');
    const pid = annText(b.pid, 20, 'badge product');
    if (!/^p\d{3}$/.test(pid)) annBad('Badge product must be a product id like p001.');
    const text_en = annText(b.text_en, 24, 'badge text');
    const text_hi = annText(b.text_hi, 24, 'badge text (Hindi)');
    if (!text_en && !text_hi) annBad('Badge for ' + pid + ' needs text.');
    byPid[pid] = { pid, text_en, text_hi, expires_at: annDate(b.expires_at, 'badge expiry') };
  }
  return {
    bar: {
      en: annText(bar.en, 160, 'Announcement bar text'),
      hi: annText(bar.hi, 160, 'Announcement bar text (Hindi)'),
      enabled: annBool(bar.enabled, 'bar enabled', true),
      ...annWindow(bar, 'Announcement bar'),
    },
    poster: {
      title_en: annText(poster.title_en, 80, 'Poster title'),
      title_hi: annText(poster.title_hi, 80, 'Poster title (Hindi)'),
      text_en: annText(poster.text_en, 300, 'Poster text'),
      text_hi: annText(poster.text_hi, 300, 'Poster text (Hindi)'),
      image: annRef(poster.image, 'Poster image'),
      link: annRef(poster.link, 'Poster link'),
      enabled: annBool(poster.enabled, 'poster enabled', false),
      ...annWindow(poster, 'Poster'),
    },
    badges: Object.values(byPid),
    offer_box: {
      text_en: annText(offer.text_en, 300, 'Offer box text'),
      text_hi: annText(offer.text_hi, 300, 'Offer box text (Hindi)'),
      enabled: annBool(offer.enabled, 'offer box enabled', false),
      ...annWindow(offer, 'Offer box'),
    },
  };
}
function announceDefaults() {
  return {
    bar: { en: ANNOUNCE_BAR_DEFAULT_EN, hi: ANNOUNCE_BAR_DEFAULT_HI, enabled: true, starts_at: null, ends_at: null },
    poster: { title_en: '', title_hi: '', text_en: '', text_hi: '', image: '', link: '', enabled: false, starts_at: null, ends_at: null },
    badges: [],
    offer_box: { text_en: '', text_hi: '', enabled: false, starts_at: null, ends_at: null },
  };
}
async function getAnnouncements() {
  const r = (await query("SELECT value FROM ops_state WHERE key = 'announcements'")).rows[0];
  const stored = (r && r.value) || {};
  // Merge over defaults so a partial/old row can never break the shape.
  const d = announceDefaults();
  return {
    bar: { ...d.bar, ...(stored.bar || {}) },
    poster: { ...d.poster, ...(stored.poster || {}) },
    badges: Array.isArray(stored.badges) ? stored.badges : [],
    offer_box: { ...d.offer_box, ...(stored.offer_box || {}) },
  };
}
async function setAnnouncements(admin, body) {
  deny(admin, ROLES.productPublish);
  const clean = cleanAnnouncements(body);
  // A badge may only point at a real product — a typo'd pid would silently
  // never show, which reads as "the admin is broken".
  if (clean.badges.length) {
    const pids = clean.badges.map(b => b.pid);
    const found = new Set((await query('SELECT public_pid FROM products WHERE public_pid = ANY($1)', [pids])).rows.map(r => r.public_pid));
    const missing = pids.filter(p => !found.has(p));
    if (missing.length) annBad('Unknown product id(s): ' + missing.join(', ') + '.');
  }
  return withTx(async (client) => {
    const before = (await client.query("SELECT value FROM ops_state WHERE key = 'announcements'")).rows[0];
    await client.query(
      `INSERT INTO ops_state (key, value, updated_by, updated_at) VALUES ('announcements',$1,$2,now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
      [JSON.stringify(clean), admin.name]);
    await auditRow(client, admin, 'announcements.update', 'ops_state', 'announcements', before ? before.value : null, clean);
    return { ok: true, announcements: clean };
  });
}
// The public view: only zones that are ON, inside their date window and
// non-empty. Everything else is simply absent (empty = hidden).
function publicAnnouncements(cfg, nowMs) {
  const now = nowMs == null ? Date.now() : nowMs;
  const live = (z) => z && z.enabled !== false
    && (!z.starts_at || new Date(z.starts_at).getTime() <= now)
    && (!z.ends_at || new Date(z.ends_at).getTime() > now);
  const out = { bar: null, poster: null, badges: {}, offer_box: null };
  if (live(cfg.bar) && (cfg.bar.en || cfg.bar.hi)) out.bar = { en: cfg.bar.en || '', hi: cfg.bar.hi || '' };
  if (live(cfg.poster) && (cfg.poster.title_en || cfg.poster.title_hi || cfg.poster.text_en || cfg.poster.text_hi || cfg.poster.image))
    out.poster = { title_en: cfg.poster.title_en || '', title_hi: cfg.poster.title_hi || '', text_en: cfg.poster.text_en || '', text_hi: cfg.poster.text_hi || '', image: cfg.poster.image || '', link: cfg.poster.link || '' };
  for (const b of cfg.badges || []) {
    if (b.expires_at && new Date(b.expires_at).getTime() <= now) continue; // auto-expire (M16/M17)
    if (b.text_en || b.text_hi) out.badges[b.pid] = { en: b.text_en || '', hi: b.text_hi || '' };
  }
  if (live(cfg.offer_box) && (cfg.offer_box.text_en || cfg.offer_box.text_hi))
    out.offer_box = { en: cfg.offer_box.text_en || '', hi: cfg.offer_box.text_hi || '' };
  return out;
}

module.exports = { ROLES, dashboard, listOrders, orderDetail, orderAction, listProducts, productDetail,
  updateProductControls, updateImageApproval, adjustStock, setThreshold, listCustomers, customerDetail,
  offersOverview, setPauseSwitch, listCreators, setCreatorStatus, whatsappOverview,
  listConfigVersions, createConfigVersion, rollbackConfig,
  updateProductPrice, createProduct, addProductImage, adjustPoints,
  getSiteSettings, setSiteSettings, getAnnouncements, setAnnouncements, publicAnnouncements,
  listTickets, updateTicket,
  listCoupons, createCoupon, updateCoupon, listAuditLog, runSweepNow, exportCsv };
