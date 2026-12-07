// AANGAN v2 automated tests (Phase 1 + Phase 3) — run against a REAL Postgres + the local server.
// Requires: DATABASE_URL set, migrations + seed already applied.
// Run: DATABASE_URL=... npm test   (output also written to tests/test-output.txt)
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = 4177, PORT2 = 4178;
const BASE = `http://127.0.0.1:${PORT}`, BASE2 = `http://127.0.0.1:${PORT2}`;
const RUN = Date.now().toString(36);
const lines = [];
let pass = 0, fail = 0;
function log(s) { lines.push(s); console.log(s); }
function check(name, cond, detail) {
  if (cond) { pass++; log(`PASS  ${name}${detail ? ' — ' + detail : ''}`); }
  else { fail++; log(`FAIL  ${name}${detail ? ' — ' + detail : ''}`); }
}
async function req(base, method, url, body, headers = {}, raw = null) {
  const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...headers },
    body: raw != null ? raw : (body != null ? JSON.stringify(body) : undefined) });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch (_) {}
  return { status: r.status, json, text };
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function waitUp(base) { for (let i = 0; i < 50; i++) { try { const r = await fetch(base + '/api/v2/catalog'); if (r.status) return; } catch (_) {} await sleep(200); } throw new Error('server did not come up'); }
// Early sign-in helper (complete-edit: points/referral orders now need a
// signed-in session — B-01). Uses the dev-echo code like section J's signIn.
async function signInPhone(phone) {
  const rc = await req(BASE, 'POST', '/api/v2/auth/request-code', { phone });
  const vf = await req(BASE, 'POST', '/api/v2/auth/verify', { phone, code: rc.json && rc.json.devCode });
  return vf.json && vf.json.token;
}

(async () => {
  process.env.AANGAN_STOCK_MODE = 'counted'; // test process requires lib/orders directly — same override as the servers
  process.env.AANGAN_ALLOW_TEST_MODE = 'true'; // complete-edit (B-02): testMode now comes from env, never the body
  const env = { ...process.env, PORT: String(PORT), ADMIN_ENABLED: 'true', CUSTOMER_CODE_DEV_ECHO: 'true', AANGAN_STOCK_MODE: 'counted', AANGAN_ALLOW_TEST_MODE: 'true',
    WHATSAPP_APP_SECRET: 'testsecret', PAYMENT_WEBHOOK_SECRET: 'paysecret', WA_VERIFY_TOKEN: 'verifytok' };
  const srv = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env, stdio: 'pipe' });
  const srv2 = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT: String(PORT2) }, stdio: 'pipe' });
  try {
    await waitUp(BASE);
    const { query, getPool } = require('../lib/db');
    const orders = require('../lib/orders');
    const liveCatalog = require('../api/_catalog.js');
    const livePricing = require('../api/_pricing.js');
    const pidByPrice = (price, eligible) => Object.keys(liveCatalog).find(p => liveCatalog[p].price === price && liveCatalog[p].eligibleBase === eligible);
    const P300 = 'p001', P3040 = 'p002'; // P300 = the Rs 450 set-eligible base pot (provisional card)
    const P600 = pidByPrice(600, false);

    // ---------- A. PRICE REGRESSION (corrected cheapest-combination matrix) ----------
    log('--- A. Price regression (v2 vs corrected matrix + live engine) ---');
    const price = (items, fulfilment = 'pickup', pincode = '') => req(BASE, 'POST', '/api/v2/price', { items, fulfilment, pincode });
    const matrix = { 1: [450, 0], 2: [900, 0], 3: [1199, 0], 4: [1599, 0], 5: [1999, 1], 6: [2398, 0], 7: [2798, 0], 8: [3198, 1], 9: [3597, 0], 10: [3997, 0], 11: [4397, 1], 12: [4796, 0] };
    for (const [n, [goods, seeds]] of Object.entries(matrix)) {
      const r = await price([{ pid: P300, qty: Number(n) }]);
      check(`eligible x${n} pickup goods=${goods} seeds=${seeds}`, r.json && r.json.goods === goods && r.json.seedPackets === seeds, `got goods=${r.json && r.json.goods} seeds=${r.json && r.json.seedPackets}`);
    }
    // live engine agreement where the live engine was right, divergence where B06 fixed it
    for (const n of [1, 2, 3, 4, 5, 8, 9, 10]) {
      const live = livePricing.priceCart([{ pid: P300, qty: n }], 'pickup', '');
      const r = await price([{ pid: P300, qty: n }]);
      check(`live-engine agreement x${n}`, r.json.goods === live.goods, `v2=${r.json.goods} live=${live.goods}`);
    }
    // B06: the CURRENT live engine already carries the cheapest-combination fix
    // (returns 2398/2798 on the provisional card) — v2 must agree with it on the full matrix.
    for (const [n, fixed] of [[6, 2398], [7, 2798]]) {
      const live = livePricing.priceCart([{ pid: P300, qty: n }], 'pickup', '');
      const r = await price([{ pid: P300, qty: n }]);
      check(`B06 corrected figures x${n}: live(post-fix)=${fixed} and v2=${fixed}`, live.goods === fixed && r.json.goods === fixed, `live=${live.goods} v2=${r.json.goods}`);
    }
    let r = await price([{ pid: P300, qty: 1 }], 'local', '302001');
    check('single local total 509', r.json.total === 509 && r.json.shipping === 59, JSON.stringify(r.json.total));
    r = await price([{ pid: P300, qty: 1 }], 'india', '110001');
    check('single shipped total 599', r.json.total === 599 && r.json.shipping === 149);
    r = await price([{ pid: P300, qty: 3 }], 'india', '110001');
    check('set of 3 shipped 1199 free shipping', r.json.total === 1199 && r.json.shipping === 0);
    r = await price([{ pid: P3040, qty: 1 }], 'pickup');
    check('3040 pickup 500', r.json.total === 500);
    r = await price([{ pid: P3040, qty: 1 }], 'india', '110001');
    check('3040 shipped 649', r.json.total === 649);
    r = await price([{ pid: P600, qty: 1 }, { pid: P3040, qty: 1 }], 'india', '110001');
    check('goods 1100 (>999) shipped: full per-pot shipping, total 1398 (NO Rs 999 threshold)', r.json.goods === 1100 && r.json.shipping === 298 && r.json.total === 1398, JSON.stringify({ g: r.json.goods, s: r.json.shipping, t: r.json.total }));
    r = await price([{ pid: P300, qty: 1 }], 'local', '110001');
    check('wrong PIN: local fulfilment with Delhi PIN rejected', r.status === 400);
    r = await price([{ pid: P300, qty: 1 }], 'india', '30201');
    check('wrong PIN: 5-digit PIN rejected', r.status === 400);
    r = await price([{ pid: P600, qty: 3 }], 'pickup');
    check('premium set rejection: 3 premium pots price as singles (1800), never a set', r.json.goods === 1800, 'goods=' + r.json.goods);
    r = await price([{ pid: P3040, qty: 3 }], 'pickup');
    check('3040 never set-builds: 3 x 500 = 1500', r.json.goods === 1500);

    // ---------- B. CATALOGUE API ----------
    log('--- B. Catalogue from DB ---');
    r = await req(BASE, 'GET', '/api/v2/catalog');
    check('catalog returns 88 published products', r.json && r.json.products.length === 88, 'n=' + (r.json && r.json.products.length));
    check('catalog payload contains NO internal SKU/model IDs', r.json && !/AAN-\d{4}/.test(JSON.stringify(r.json)));
    r = await req(BASE, 'GET', '/api/v2/product/gold-leaf-night');
    check('product by slug: size as printed + labelled H/D', r.json && r.json.sizePrinted.includes('HEIGHT-10') && r.json.sizeLabelled && r.json.sizeLabelled.heightCm === 10);

    // ---------- C. ORDER LIFECYCLE ----------
    log('--- C. Order lifecycle (reserve -> pay -> QC gate -> ship -> deliver -> refund) ---');
    const sku300 = liveCatalog[P300].sku;
    await query("UPDATE inventory SET on_hand = 10 WHERE sku = $1", [sku300]);
    await query("INSERT INTO stock_movements (sku, type, qty_delta, actor, reason) VALUES ($1,'adjustment',10,'test-setup','phase1 test stock')", [sku300]);
    const referrer = (await query("INSERT INTO customers (phone, name, created_via) VALUES ($1,'Referrer','test') RETURNING id", ['9811111111'])).rows[0];
    await query('INSERT INTO referral_codes (customer_id, code) VALUES ($1,$2)', [referrer.id, 'REF' + RUN.toUpperCase()]);
    const refereePhone = '9822222222';
    const referee = (await query("INSERT INTO customers (phone, name, created_via) VALUES ($1,'Referee','test') RETURNING id", [refereePhone])).rows[0];
    await query("INSERT INTO points_ledger (customer_id, type, points, status) VALUES ($1,'earn_purchase',100,'available')", [referee.id]);
    await query("INSERT INTO coupons (code, discount_paise, min_goods_paise) VALUES ('TEST20', 2000, 0)");

    const idem = 'idem-' + RUN;
    const refereeTok = await signInPhone(refereePhone); // B-01: points/referral need a session
    const orderBody = { idempotencyKey: idem, items: [{ pid: P300, qty: 3 }], fulfilment: 'pickup', name: 'Referee', phone: refereePhone,
      offers: { points: 40, couponCode: 'TEST20', referralCode: 'REF' + RUN.toUpperCase() }, testMode: true };
    r = await req(BASE, 'POST', '/api/v2/order', orderBody, { Authorization: 'Bearer ' + refereeTok });
    const ordNum = r.json && r.json.order_number;
    check('order created: set3 with referral30+points20+coupon0 (per-order cap 50, founder points rule) -> discount Rs 50, total Rs 1149',
      r.status === 200 && r.json.discount.paise === 5000 && r.json.total.paise === 114900, JSON.stringify(r.json && { d: r.json.discount, t: r.json.total, o: r.json.offers }));
    check('offer trim recorded (cap applied)', r.json && r.json.offers && r.json.offers.trimmed === true);
    const ord = (await query('SELECT * FROM orders WHERE order_number = $1', [ordNum])).rows[0];
    const redeemAtPlace = (await query("SELECT COUNT(*)::int n FROM points_ledger WHERE order_id = $1 AND type = 'redeem'", [ord.id])).rows[0].n;
    check('settle-on-confirm: NO points ledger row written at placement (reserved only)', redeemAtPlace === 0);
    check('order axes at creation: created/pending/stock_reserved', ord.status_order === 'created' && ord.status_payment === 'pending' && ord.status_fulfilment === 'stock_reserved');
    let inv = (await query('SELECT * FROM inventory WHERE sku = $1', [sku300])).rows[0];
    check('stock reserved: on_hand 10, reserved 3, available 7', inv.on_hand === 10 && inv.reserved === 3 && inv.available === 7, JSON.stringify(inv));
    const led = (await query('SELECT * FROM offers_ledger WHERE order_id = $1', [ord.id])).rows[0];
    check('offers_ledger written in the same transaction (O=5000 paise, seed n/a)', led && Number(led.offer_value_paise) === 5000);
    const replay = await req(BASE, 'POST', '/api/v2/order', orderBody, { Authorization: 'Bearer ' + refereeTok });
    inv = (await query('SELECT * FROM inventory WHERE sku = $1', [sku300])).rows[0];
    check('idempotent replay: same order number, no double reservation', replay.json.order_number === ordNum && inv.reserved === 3);
    const oos = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'oos-' + RUN, items: [{ pid: 'p003', qty: 1 }], fulfilment: 'pickup', name: 'Referee', phone: refereePhone, testMode: true });
    const oosRows = await query('SELECT COUNT(*)::int n FROM orders WHERE idempotency_key = $1', ['oos-' + RUN]);
    check('out-of-stock order rejected cleanly, nothing persisted', oos.status === 400 && oosRows.rows[0].n === 0, 'status=' + oos.status);

    await orders.verifyPayment(ord.id, 'test-admin', { providerTxnRef: 'UPI-TEST-1' });
    inv = (await query('SELECT * FROM inventory WHERE sku = $1', [sku300])).rows[0];
    check('payment verified by named admin: stock deducted (on_hand 7, reserved 0)', inv.on_hand === 7 && inv.reserved === 0);
    const earnC = (await query("SELECT * FROM points_ledger WHERE order_id = $1 AND type = 'earn_purchase'", [ord.id])).rows[0];
    const redeemC = (await query("SELECT * FROM points_ledger WHERE order_id = $1 AND type = 'redeem'", [ord.id])).rows[0];
    check('settle-on-confirm: earn 10/pot (30) available + spend (-20) settled at confirm, 45-day expiry',
      earnC && earnC.points === 30 && earnC.status === 'available' && earnC.expires_at && redeemC && redeemC.points === -20,
      JSON.stringify({ earn: earnC && { p: earnC.points, s: earnC.status }, redeem: redeemC && redeemC.points }));
    await orders.advanceFulfilment(ord.id, 'stock_verified', 'test-admin');
    await orders.advanceFulfilment(ord.id, 'picking', 'test-admin');
    await orders.advanceFulfilment(ord.id, 'qc_pending', 'test-admin');
    let gateErr = null;
    try { await orders.advanceFulfilment(ord.id, 'packed', 'test-admin'); } catch (e) { gateErr = e; }
    check('QC GATE: pack blocked with no QC record', gateErr && gateErr.code === 'QC_GATE');
    await orders.submitQC(ord.id, 'test-admin', { photoRefs: ['qc1.jpg', 'qc2.jpg'], packingEvidenceRef: 'pack.jpg', passed: true });
    gateErr = null;
    try { await orders.advanceFulfilment(ord.id, 'packed', 'test-admin'); } catch (e) { gateErr = e; }
    check('QC GATE: pack still blocked with only 2 photos', gateErr && gateErr.code === 'QC_GATE');
    await orders.submitQC(ord.id, 'test-admin', { photoRefs: ['qc1.jpg', 'qc2.jpg', 'qc3.jpg'], packingEvidenceRef: 'pack.jpg', passed: true });
    await orders.advanceFulfilment(ord.id, 'packed', 'test-admin');
    check('pack succeeds with passed QC (3 photos + packing evidence)', true);
    await orders.advanceFulfilment(ord.id, 'dispatch_ready', 'test-admin');
    // Phase-3 (F-04): this order is PICKUP — it must ship WITHOUT inventing a
    // tracking ref (the old assertion encoded the bug). Delivery orders are
    // still blocked without a real ref (asserted in U3b).
    await orders.advanceFulfilment(ord.id, 'shipped', 'test-admin');
    check('pickup dispatch without tracking reference (no fake ref invented)', true);
    await orders.advanceFulfilment(ord.id, 'out_for_delivery', 'test-admin');
    await orders.advanceFulfilment(ord.id, 'delivered', 'test-admin');
    const earnRows = (await query("SELECT COUNT(*)::int n FROM points_ledger WHERE order_id = $1 AND type = 'earn_purchase'", [ord.id])).rows[0].n;
    check('delivery earns nothing new (earn already settled at confirm)', earnRows === 1);
    let win = await orders.rollingWindow({ query }, true);
    check('rolling window before close: 0 (not yet completed)', win.count === 0);
    await orders.closeOrder(ord.id, 'test-admin');
    win = await orders.rollingWindow({ query }, true);
    check('rolling window after close: 1 order, G=1199, O=50 (4.17% <= 5%)', win.count === 1 && win.sumG === 1199 && win.sumO === 50, JSON.stringify(win));
    r = await req(BASE, 'GET', `/api/v2/track/${ordNum}?phone=${refereePhone}`);
    check('track with matching phone: Delivered', r.json && r.json.status === 'Delivered', JSON.stringify(r.json && r.json.status));
    r = await req(BASE, 'GET', `/api/v2/track/${ordNum}?phone=9899999999`);
    check('track with wrong phone: 404, no data leaked', r.status === 404);

    await orders.refundOrder(ord.id, 'test-admin', { scope: 'full' });
    const after = (await query('SELECT * FROM orders WHERE id = $1', [ord.id])).rows[0];
    inv = (await query('SELECT * FROM inventory WHERE sku = $1', [sku300])).rows[0];
    const bal = (await query('SELECT available_points FROM points_balances WHERE customer_id = $1', [referee.id])).rows[0];
    const earnAfter = (await query("SELECT status FROM points_ledger WHERE order_id = $1 AND type = 'earn_purchase'", [ord.id])).rows[0];
    const refRow = (await query('SELECT status FROM referrals WHERE order_id = $1', [ord.id])).rows[0];
    win = await orders.rollingWindow({ query }, true);
    check('refund reversal: payment refunded + stock returned (on_hand 10)', after.status_payment === 'refunded' && inv.on_hand === 10);
    check('refund reversal: earned points voided, redeemed 2 points restored (balance back to 100)', earnAfter.status === 'voided' && Number(bal.available_points) === 100, 'bal=' + (bal && bal.available_points));
    check('refund reversal: referral void + order leaves rolling window', refRow.status === 'void' && win.count === 0);

    // ---------- C2. Payment webhook happy path on a fresh pending order ----------
    log('--- C2. Payment webhook ---');
    const o2 = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'wh-' + RUN, items: [{ pid: P300, qty: 1 }], fulfilment: 'pickup', name: 'Referee', phone: refereePhone, testMode: true });
    const o2num = o2.json.order_number;
    const payload = JSON.stringify({ event_id: 'evt-' + RUN, event: 'payment.captured', order_number: o2num, amount_paise: 45000, payment_id: 'pay_' + RUN });
    const sig = 'sha256=' + crypto.createHmac('sha256', 'paysecret').update(payload).digest('hex');
    r = await req(BASE, 'POST', '/api/v2/webhooks/payment', null, { 'x-webhook-signature': sig }, payload);
    await sleep(300);
    const o2row = (await query('SELECT status_payment FROM orders WHERE order_number = $1', [o2num])).rows[0];
    const inbox = (await query("SELECT processing_status FROM webhook_inbox WHERE provider = 'payment' AND event_id = $1", ['evt-' + RUN])).rows[0];
    check('signed payment webhook verifies payment (receipt + processing recorded)', o2row.status_payment === 'paid' && inbox && inbox.processing_status === 'processed', JSON.stringify({ pay: o2row.status_payment, inbox: inbox && inbox.processing_status }));
    r = await req(BASE, 'POST', '/api/v2/webhooks/payment', null, { 'x-webhook-signature': sig }, payload);
    check('duplicate webhook event deduped', r.json && r.json.duplicate === true);
    const badPayload = JSON.stringify({ event_id: 'evt-bad-' + RUN, event: 'payment.captured', order_number: o2num, amount_paise: 45000 });
    r = await req(BASE, 'POST', '/api/v2/webhooks/payment', null, { 'x-webhook-signature': 'sha256=deadbeef' }, badPayload);
    const badInbox = (await query("SELECT processing_status, signature_valid FROM webhook_inbox WHERE event_id = $1", ['evt-bad-' + RUN])).rows[0];
    check('bad-signature webhook stored as rejected, never processed', badInbox && badInbox.processing_status === 'rejected_bad_signature' && badInbox.signature_valid === false);

    // ---------- D. ADMIN AUTH ----------
    log('--- D. Admin auth skeleton ---');
    const bcrypt = require('bcryptjs');
    const testPw = 'Pw-' + RUN + '-xyz';
    await query("INSERT INTO admin_users (name, email, password_hash, role) VALUES ('Test Owner', $1, $2, 'owner')", ['owner-' + RUN + '@test.local', bcrypt.hashSync(testPw, 10)]);
    r = await req(BASE, 'POST', '/api/v2/admin/login', { email: 'owner-' + RUN + '@test.local', password: 'wrong-password' });
    check('admin login wrong password -> 401', r.status === 401);
    r = await req(BASE, 'POST', '/api/v2/admin/login', { email: 'owner-' + RUN + '@test.local', password: testPw });
    const token = r.json && r.json.token;
    check('admin login with bcrypt password -> session token', r.status === 200 && !!token);
    const auditN = await query("SELECT COUNT(*)::int n FROM audit_log WHERE action = 'admin.login'");
    check('admin login written to audit_log', auditN.rows[0].n >= 1);
    r = await req(BASE, 'GET', '/api/v2/admin/overview', null, { Authorization: 'Bearer ' + token });
    check('overview with session: real counts (pending payments >= 0, rolling5 block present)', r.status === 200 && r.json && !!r.json.rolling5_live, JSON.stringify(r.json && r.json.rolling5_live));
    r = await req(BASE, 'GET', '/api/v2/admin/overview');
    check('overview without session -> 401', r.status === 401);
    await req(BASE, 'POST', '/api/v2/admin/logout', null, { Authorization: 'Bearer ' + token });
    r = await req(BASE, 'GET', '/api/v2/admin/overview', null, { Authorization: 'Bearer ' + token });
    check('logout revokes session -> 401', r.status === 401);
    r = await req(BASE2, 'POST', '/api/v2/admin/login', { email: 'owner-' + RUN + '@test.local', password: testPw });
    check('admin DISABLED unless ADMIN_ENABLED (second instance without the flag) -> 403', r.status === 403, 'status=' + r.status);

    // ---------- E. WHATSAPP WEBHOOK ----------
    log('--- E. WhatsApp webhook ---');
    r = await req(BASE, 'GET', `/api/v2/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verifytok&hub.challenge=CH123`);
    check('Meta verification challenge honoured', r.status === 200 && r.text === 'CH123');
    r = await req(BASE, 'GET', `/api/v2/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=CH123`);
    check('Meta verification with wrong token -> 403', r.status === 403);
    const waPayload = JSON.stringify({ entry: [{ changes: [{ value: { statuses: [{ id: 'wamid.' + RUN, status: 'delivered' }] } }] }] });
    const waSig = 'sha256=' + crypto.createHmac('sha256', 'testsecret').update(waPayload).digest('hex');
    r = await req(BASE, 'POST', '/api/v2/webhooks/whatsapp', null, { 'x-hub-signature-256': waSig }, waPayload);
    await sleep(300);
    const waInbox = (await query("SELECT processing_status FROM webhook_inbox WHERE provider = 'meta' AND event_id = $1", ['wamid.' + RUN + ':delivered'])).rows[0];
    check('signed WhatsApp status webhook stored + processed', waInbox && waInbox.processing_status === 'processed', JSON.stringify(waInbox));
    r = await req(BASE, 'POST', '/api/v2/webhooks/whatsapp', null, { 'x-hub-signature-256': waSig }, waPayload);
    check('duplicate WhatsApp event deduped', r.json && r.json.duplicate === true);

    // ================= PHASE 3 =================
    // Fresh admin logins for this phase (owner from section D is logged out by now).
    const bcrypt3 = require('bcryptjs');
    const pw3 = 'Pw3-' + RUN + '-xyz';
    const mkAdmin = async (name, email, role) => {
      await query("INSERT INTO admin_users (name, email, password_hash, role) VALUES ($1,$2,$3,$4) ON CONFLICT (email) DO NOTHING", [name, email, bcrypt3.hashSync(pw3, 10), role]);
      const lr = await req(BASE, 'POST', '/api/v2/admin/login', { email, password: pw3 });
      return lr.json && lr.json.token;
    };
    const ownerTok = await mkAdmin('Phase3 Owner', 'owner3-' + RUN + '@test.local', 'owner');
    const viewerTok = await mkAdmin('Phase3 Viewer', 'viewer3-' + RUN + '@test.local', 'auditor_readonly');
    const stockTok = await mkAdmin('Phase3 Stock', 'stock3-' + RUN + '@test.local', 'inventory');
    const AUTH = t => ({ Authorization: 'Bearer ' + t });
    check('phase3 admin logins (owner / viewer / inventory)', !!ownerTok && !!viewerTok && !!stockTok);

    // ---------- F. STOREFRONT CONTROL MATRIX ----------
    log('--- F. Storefront control matrix (publication / availability / image approval) ---');
    const cat0 = await req(BASE, 'GET', '/api/v2/catalog');
    const probe = cat0.json.products.find(p => p.pid === 'p010');
    const prodRow = (await query('SELECT id FROM products WHERE public_pid = $1', ['p010'])).rows[0];
    const ctl = (changes) => req(BASE, 'POST', '/api/v2/admin/product-controls', { productId: prodRow.id, changes }, AUTH(ownerTok));
    r = await ctl({ publication_status: 'draft' });
    let cat = await req(BASE, 'GET', '/api/v2/catalog');
    let pr = await req(BASE, 'GET', '/api/v2/product/' + probe.slug);
    check('DRAFT product vanishes from catalog + product page 404', r.status === 200 && !cat.json.products.some(p => p.pid === 'p010') && pr.status === 404);
    await ctl({ publication_status: 'hidden' });
    cat = await req(BASE, 'GET', '/api/v2/catalog');
    check('HIDDEN product also vanishes from catalog', !cat.json.products.some(p => p.pid === 'p010'));
    await ctl({ publication_status: 'published', availability_status: 'out_of_stock' });
    cat = await req(BASE, 'GET', '/api/v2/catalog');
    const probeNow = cat.json.products.find(p => p.pid === 'p010');
    check('PUBLISHED + OUT_OF_STOCK renders in catalog, flagged out_of_stock', !!probeNow && probeNow.availability === 'out_of_stock');
    r = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'f-oos-' + RUN, items: [{ pid: 'p010', qty: 1 }], fulfilment: 'pickup', name: 'Probe', phone: '9812341234', testMode: true });
    check('OUT_OF_STOCK product cannot be ordered', r.status === 400, 'status=' + r.status);
    await ctl({ availability_status: 'temp_unavailable' });
    r = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'f-tu-' + RUN, items: [{ pid: 'p010', qty: 1 }], fulfilment: 'pickup', name: 'Probe', phone: '9812341234', testMode: true });
    check('TEMP_UNAVAILABLE product cannot be ordered', r.status === 400);
    await ctl({ availability_status: 'in_stock' });
    // per-image approval gate: a NEW image starts pending and must not render
    const imgIns = (await query("INSERT INTO product_images (product_id, slot, file_ref, officer_status) VALUES ($1,'gallery-9','/img/probe/probe-test.jpg','pending_review') RETURNING id", [prodRow.id])).rows[0];
    cat = await req(BASE, 'GET', '/api/v2/catalog');
    check('pending-review image does NOT render on the storefront', !((cat.json.products.find(p => p.pid === 'p010').images) || []).some(i => i.file === '/img/probe/probe-test.jpg'));
    r = await req(BASE, 'POST', '/api/v2/admin/product-controls', { imageId: imgIns.id, officer_status: 'approved' }, AUTH(ownerTok));
    cat = await req(BASE, 'GET', '/api/v2/catalog');
    check('approved image renders on the storefront', r.status === 200 && ((cat.json.products.find(p => p.pid === 'p010').images) || []).some(i => i.file === '/img/probe/probe-test.jpg'));

    // ---------- G. ADMIN ROLE GATING ----------
    log('--- G. Admin role gating (viewer cannot change stock, prices or controls) ---');
    r = await req(BASE, 'POST', '/api/v2/admin/inventory', { action: 'adjust', sku: sku300, kind: 'adjustment', qty: 1, reason: 'viewer attempt' }, AUTH(viewerTok));
    check('viewer (auditor_readonly) stock adjustment -> 403', r.status === 403, 'status=' + r.status);
    r = await req(BASE, 'POST', '/api/v2/admin/product-controls', { productId: prodRow.id, changes: { availability_status: 'out_of_stock' } }, AUTH(viewerTok));
    check('viewer product control change -> 403', r.status === 403);
    r = await req(BASE, 'POST', '/api/v2/admin/config', { config: { shipping_rule: 'LOCKED_CARD', bundles: { set_of_3: { price: 1199 }, set_of_4: { price: 1599 }, set_of_5: { price: 1999 } } }, founder_decision_ref: 'viewer attempt' }, AUTH(stockTok));
    check('non-owner config version -> 403 (prices change only via owner + founder reference)', r.status === 403);
    const invBefore = (await query('SELECT on_hand FROM inventory WHERE sku = $1', [sku300])).rows[0].on_hand;
    r = await req(BASE, 'POST', '/api/v2/admin/inventory', { action: 'adjust', sku: sku300, kind: 'adjustment', qty: 0, reason: '' }, AUTH(stockTok));
    check('stock change without a reason -> 400 (no silent edits)', r.status === 400);
    r = await req(BASE, 'POST', '/api/v2/admin/inventory', { action: 'adjust', sku: sku300, kind: 'received', qty: 5, reason: 'phase3 test receipt' }, AUTH(stockTok));
    const invAfter = (await query('SELECT on_hand FROM inventory WHERE sku = $1', [sku300])).rows[0].on_hand;
    const mvRow = (await query("SELECT actor, reason FROM stock_movements WHERE sku = $1 AND type = 'received' ORDER BY created_at DESC LIMIT 1", [sku300])).rows[0];
    check('inventory role records a movement (+5) with named actor + reason', r.status === 200 && invAfter === invBefore + 5 && mvRow && mvRow.actor === 'Phase3 Stock' && mvRow.reason === 'phase3 test receipt', JSON.stringify({ invBefore, invAfter, mvRow }));

    // ---------- H. CHANGE LOG ----------
    log('--- H. Named-actor change log ---');
    r = await req(BASE, 'GET', '/api/v2/admin/products?id=' + prodRow.id, null, AUTH(ownerTok));
    const logFields = (r.json.change_log || []).map(x => x.action);
    check('product change log records the control changes with the named actor',
      logFields.includes('product.publication_status') && logFields.includes('product.availability_status') &&
      (r.json.change_log || []).every(x => x.actor_name === 'Phase3 Owner'), JSON.stringify(logFields));

    // ---------- I. QC GATE THROUGH THE ADMIN API ----------
    log('--- I. QC gate through the Admin UI path ---');
    const oI = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'qc-api-' + RUN, items: [{ pid: P300, qty: 1 }], fulfilment: 'pickup', name: 'QC Path', phone: '9833333333', testMode: true });
    const lst = await req(BASE, 'GET', '/api/v2/admin/orders?q=' + oI.json.order_number, null, AUTH(ownerTok));
    const oId = lst.json.orders[0].id;
    const act = (body) => req(BASE, 'POST', '/api/v2/admin/order-action', body, AUTH(ownerTok));
    r = await act({ orderId: oId, action: 'verify_payment', providerTxnRef: 'UPI-QC-1' });
    check('admin API: payment verified', r.status === 200);
    await act({ orderId: oId, action: 'advance', toState: 'stock_verified' });
    await act({ orderId: oId, action: 'advance', toState: 'picking' });
    await act({ orderId: oId, action: 'advance', toState: 'qc_pending' });
    r = await act({ orderId: oId, action: 'advance', toState: 'packed' });
    check('admin API: pack blocked with no QC (409 QC_GATE)', r.status === 409 && r.json.error.code === 'QC_GATE', 'status=' + r.status);
    const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
    const up = async () => (await req(BASE, 'POST', '/api/v2/admin/uploads', { dataUrl: PNG }, AUTH(ownerTok))).json.ref;
    const refs2 = [await up(), await up()];
    await act({ orderId: oId, action: 'submit_qc', photoRefs: refs2, packingEvidenceRef: await up(), passed: true });
    r = await act({ orderId: oId, action: 'advance', toState: 'packed' });
    check('admin API: pack still blocked with only 2 QC photos', r.status === 409);
    const refs3 = [await up(), await up(), await up()];
    await act({ orderId: oId, action: 'submit_qc', photoRefs: refs3, packingEvidenceRef: await up(), passed: true });
    r = await act({ orderId: oId, action: 'advance', toState: 'packed' });
    check('admin API: pack succeeds with 3 photos + packing evidence', r.status === 200);
    await act({ orderId: oId, action: 'advance', toState: 'dispatch_ready' });
    // Phase-3 (F-04): this order is PICKUP — dispatch without a tracking ref
    // must succeed (no fake ref). Delivery orders stay blocked (U3b).
    r = await act({ orderId: oId, action: 'advance', toState: 'shipped', carrier: 'TestCourier' });
    check('admin API: pickup dispatch without tracking ref succeeds (no fake ref)', r.status === 200);
    await act({ orderId: oId, action: 'advance', toState: 'out_for_delivery' });
    r = await act({ orderId: oId, action: 'advance', toState: 'delivered' });
    const det = await req(BASE, 'GET', '/api/v2/admin/orders?id=' + oId, null, AUTH(ownerTok));
    check('admin API: full journey to delivered, timeline recorded', r.status === 200 && det.json.order.status_fulfilment === 'delivered' && det.json.timeline.length >= 8, 'tl=' + det.json.timeline.length);

    // ---------- J. CUSTOMER ACCOUNTS ----------
    log('--- J. Customer accounts (sign-in, server cart, points, check-in) ---');
    const signIn = async (phone) => {
      const rc = await req(BASE, 'POST', '/api/v2/auth/request-code', { phone });
      const vc = await req(BASE, 'POST', '/api/v2/auth/verify', { phone, code: rc.json.devCode });
      return vc.json && vc.json.token;
    };
    r = await req(BASE, 'POST', '/api/v2/auth/request-code', { phone: '9844444444' });
    check('sign-in code issued (dev echo in local test env)', r.status === 200 && !!r.json.devCode);
    const badVc = await req(BASE, 'POST', '/api/v2/auth/verify', { phone: '9844444444', code: '000000' });
    check('wrong sign-in code -> 401', badVc.status === 401);
    const custTok = await signIn('9844444444');
    check('sign-in with the right code issues a session', !!custTok);
    const CAUTH = { Authorization: 'Bearer ' + custTok };
    let acc = await req(BASE, 'GET', '/api/v2/account', null, CAUTH);
    const refCode1 = acc.json.referral.code;
    acc = await req(BASE, 'GET', '/api/v2/account', null, CAUTH);
    check('account loads; referral code is stable across calls', !!refCode1 && acc.json.referral.code === refCode1, refCode1);
    await req(BASE, 'POST', '/api/v2/cart', { items: [{ pid: P300, qty: 2 }] }, CAUTH);
    let cartV = await req(BASE, 'GET', '/api/v2/cart', null, CAUTH);
    check('server cart persists items', cartV.json.items.length === 1 && cartV.json.items[0].qty === 2, JSON.stringify(cartV.json.items));
    await req(BASE, 'POST', '/api/v2/cart/merge', { items: [{ pid: P300, qty: 1 }, { pid: P3040, qty: 1 }] }, CAUTH);
    cartV = await req(BASE, 'GET', '/api/v2/cart', null, CAUTH);
    check('guest-bag merge adds quantities server-side', cartV.json.items.find(i => i.pid === P300).qty === 3 && cartV.json.items.some(i => i.pid === P3040));
    r = await req(BASE, 'POST', '/api/v2/account/checkin', {}, CAUTH);
    check('daily check-in awards 2 points', r.status === 200 && r.json.awarded === 2, JSON.stringify(r.json));
    r = await req(BASE, 'POST', '/api/v2/account/checkin', {}, CAUTH);
    check('second check-in the same day is refused', r.status === 400);
    const capTok = await signIn('9855555555');
    const capCust = (await query('SELECT id FROM customers WHERE phone = $1', ['9855555555'])).rows[0];
    await query("INSERT INTO points_ledger (customer_id, type, points, status) VALUES ($1,'earn_checkin',50,'available')", [capCust.id]);
    r = await req(BASE, 'POST', '/api/v2/account/checkin', {}, { Authorization: 'Bearer ' + capTok });
    check('monthly check-in hard cap (50) refuses further check-ins', r.status === 400);
    // check-in points are NOT redeemable before the first delivered paid order
    const gateCust = (await query("INSERT INTO customers (phone, name, created_via) VALUES ('9866666666','Gate Test','test') RETURNING id")).rows[0];
    await query("INSERT INTO points_ledger (customer_id, type, points, status) VALUES ($1,'earn_checkin',20,'available')", [gateCust.id]);
    const gateTok = await signIn('9866666666');
    acc = await req(BASE, 'GET', '/api/v2/account', null, { Authorization: 'Bearer ' + gateTok });
    check('account shows check-in points locked by the delivered-order gate (redeemable 0)', acc.json.points.available === 20 && acc.json.points.redeemable === 0, JSON.stringify(acc.json.points));
    r = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'gate-' + RUN, items: [{ pid: P300, qty: 3 }], fulfilment: 'pickup', name: 'Gate Test', phone: '9866666666', offers: { points: 20 }, testMode: true }, { Authorization: 'Bearer ' + gateTok });
    check('checkout cannot spend gated check-in points (applied points = 0)', r.status === 200 && r.json.offers.applied.pointsRs === 0, JSON.stringify(r.json.offers));

    // ---------- K. SWEEPERS ----------
    log('--- K. Sweepers (dry-run default, idempotent) ---');
    const sweepers = require('../lib/sweepers');
    const refCustId = referee.id;
    await query("INSERT INTO points_ledger (customer_id, type, points, status, unlock_at, expires_at) VALUES ($1,'earn_purchase',15,'locked', now() - interval '1 hour', now() + interval '44 days')", [refCustId]);
    let sw = await sweepers.unlockPoints({});
    const stillLocked = (await query("SELECT COUNT(*)::int n FROM points_ledger WHERE customer_id = $1 AND status = 'locked'", [refCustId])).rows[0].n;
    check('unlock dry-run reports but writes nothing', sw.count >= 1 && stillLocked >= 1, 'count=' + sw.count);
    sw = await sweepers.unlockPoints({ apply: true });
    const nowAvail = (await query("SELECT COUNT(*)::int n FROM points_ledger WHERE customer_id = $1 AND status = 'locked'", [refCustId])).rows[0].n;
    check('unlock apply moves due points to available', nowAvail === 0);
    sw = await sweepers.unlockPoints({ apply: true });
    check('unlock is idempotent (second run affects 0)', sw.count === 0);
    await query("INSERT INTO points_ledger (customer_id, type, points, status, expires_at) VALUES ($1,'earn_checkin',5,'available', now() - interval '1 hour')", [refCustId]);
    sw = await sweepers.expirePoints({ apply: true });
    const expRow = (await query("SELECT status FROM points_ledger WHERE customer_id = $1 AND type = 'earn_checkin' AND points = 5 ORDER BY created_at DESC LIMIT 1", [refCustId])).rows[0];
    check('expiry apply expires overdue points', sw.count >= 1 && expRow.status === 'expired');
    sw = await sweepers.expirePoints({ apply: true });
    check('expiry is idempotent', sw.count === 0);
    await sweepers.checkinRollover({ apply: true });
    await sweepers.checkinRollover({ apply: true });
    const rollN = (await query("SELECT COUNT(*)::int n FROM audit_log WHERE action = 'checkin.month_rollover'")).rows[0].n;
    check('check-in month rollover bookkeeping written exactly once', rollN === 1, 'n=' + rollN);
    // liability pause trigger
    const richCust = (await query("INSERT INTO customers (phone, name, created_via) VALUES ('9899999990','Liability Test','test') RETURNING id")).rows[0];
    await query("INSERT INTO points_ledger (customer_id, type, points, status) VALUES ($1,'earn_purchase',1100,'available')", [richCust.id]);
    sw = await sweepers.liabilityCheck({});
    check('liability dry-run: over the Rs 1,000 line, pause proposed, not written', sw.liability_rs > 1000 && sw.action === 'pause_points_issuance' && (await query("SELECT value FROM ops_state WHERE key = 'points_paused'")).rows[0].value.paused === false, 'liability=' + sw.liability_rs);
    sw = await sweepers.liabilityCheck({ apply: true });
    check('liability apply auto-pauses points issuance', (await query("SELECT value FROM ops_state WHERE key = 'points_paused'")).rows[0].value.paused === true);
    // while paused, a delivered order earns NOTHING
    const oK = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'pause-earn-' + RUN, items: [{ pid: P300, qty: 1 }], fulfilment: 'pickup', name: 'Pause Earn', phone: '9877777777', testMode: true });
    const oKrow = (await query('SELECT id FROM orders WHERE order_number = $1', [oK.json.order_number])).rows[0];
    await orders.verifyPayment(oKrow.id, 'test-admin', {});
    for (const st of ['stock_verified', 'picking', 'qc_pending']) await orders.advanceFulfilment(oKrow.id, st, 'test-admin');
    await orders.submitQC(oKrow.id, 'test-admin', { photoRefs: ['a', 'b', 'c'], packingEvidenceRef: 'p', passed: true });
    await orders.advanceFulfilment(oKrow.id, 'packed', 'test-admin');
    await orders.advanceFulfilment(oKrow.id, 'dispatch_ready', 'test-admin');
    await orders.advanceFulfilment(oKrow.id, 'shipped', 'test-admin', { carrier: 'TC', trackingRef: 'TRK-K' });
    await orders.advanceFulfilment(oKrow.id, 'out_for_delivery', 'test-admin');
    await orders.advanceFulfilment(oKrow.id, 'delivered', 'test-admin');
    const earnK = (await query("SELECT COUNT(*)::int n FROM points_ledger WHERE order_id = $1 AND type = 'earn_purchase'", [oKrow.id])).rows[0].n;
    check('while issuance is paused, confirm earns no points', earnK === 0);
    r = await req(BASE, 'POST', '/api/v2/admin/offers', { key: 'points_paused', paused: false, reason: 'phase3 test cleanup' }, AUTH(ownerTok));
    check('admin can clear the pause (named actor, audited)', r.status === 200 && (await query("SELECT value FROM ops_state WHERE key = 'points_paused'")).rows[0].value.paused === false);
    // reservation expiry
    const oR = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'res-exp-' + RUN, items: [{ pid: P300, qty: 2 }], fulfilment: 'pickup', name: 'Res Exp', phone: '9888888888', testMode: true });
    const oRrow = (await query('SELECT id FROM orders WHERE order_number = $1', [oR.json.order_number])).rows[0];
    await query("UPDATE stock_reservations SET expires_at = now() - interval '5 minutes' WHERE order_id = $1", [oRrow.id]);
    const resBefore = (await query('SELECT reserved FROM inventory WHERE sku = $1', [sku300])).rows[0].reserved;
    sw = await sweepers.reservationExpiry({});
    check('reservation-expiry dry-run finds the stale reservation, writes nothing', sw.count >= 1 && (await query('SELECT reserved FROM inventory WHERE sku = $1', [sku300])).rows[0].reserved === resBefore);
    sw = await sweepers.reservationExpiry({ apply: true });
    const resAfter = (await query('SELECT reserved FROM inventory WHERE sku = $1', [sku300])).rows[0].reserved;
    const relMv = (await query("SELECT COUNT(*)::int n FROM stock_movements WHERE order_id = $1 AND type = 'released'", [oRrow.id])).rows[0].n;
    const resStatus = (await query('SELECT status FROM stock_reservations WHERE order_id = $1', [oRrow.id])).rows[0].status;
    check('reservation-expiry apply releases stock via a movement entry', resAfter === resBefore - 2 && relMv === 1 && resStatus === 'expired', JSON.stringify({ resBefore, resAfter, relMv, resStatus }));
    sw = await sweepers.reservationExpiry({ apply: true });
    check('reservation-expiry is idempotent', sw.count === 0);
    // whatsapp freshness: Phase-3 (F-02) — while the sender is NOT configured
    // (test env has no WhatsApp env), queued jobs are NEVER dropped: they wait
    // in the queue (visible in admin). The 240-min stale-drop applies only
    // once a real sender exists.
    const staleJob = (await query("INSERT INTO message_jobs (kind, recipient, template_name, payload, status, created_at) VALUES ('customer_update','9812345678','order_confirmation','{}','queued', now() - interval '10 hours') RETURNING id")).rows[0];
    sw = await sweepers.whatsappFreshness({ apply: true });
    const jobNow = (await query('SELECT status FROM message_jobs WHERE id = $1', [staleJob.id])).rows[0].status;
    check('sender not configured: stale queued WhatsApp job stays queued (never silently dropped)', sw.count === 0 && sw.pending_queued >= 1 && jobNow === 'queued', JSON.stringify({ sw, jobNow }));
    sw = await sweepers.whatsappFreshness({ apply: true });
    check('whatsapp-freshness is idempotent', sw.count === 0);

    // ---------- L. BUSINESS CONFIG VERSIONING ----------
    log('--- L. business_config versioning (never edited in place) ---');
    const cfgNow = await req(BASE, 'GET', '/api/v2/admin/config', null, AUTH(ownerTok));
    const clone = JSON.parse(JSON.stringify(cfgNow.json.active_config)); delete clone.version;
    r = await req(BASE, 'POST', '/api/v2/admin/config', { config: clone }, AUTH(ownerTok));
    check('new version WITHOUT a founder-decision reference -> 400', r.status === 400);
    r = await req(BASE, 'POST', '/api/v2/admin/config', { config: clone, founder_decision_ref: 'phase3 test — founder test decision ' + RUN }, AUTH(ownerTok));
    check('new version with founder reference is created + activated', r.status === 200 && r.json.version === 'v2', JSON.stringify(r.json));
    const pr2 = await req(BASE, 'POST', '/api/v2/price', { items: [{ pid: P300, qty: 1 }], fulfilment: 'pickup' });
    check('pricing now reports config v2; LOCKED_CARD still active (509 local check next)', pr2.json.configVersion === 'v2' && pr2.json.rule === 'LOCKED_CARD');
    const pr3 = await req(BASE, 'POST', '/api/v2/price', { items: [{ pid: P300, qty: 1 }], fulfilment: 'local', pincode: '302001' });
    check('locked card unchanged under v2 (single local = 509)', pr3.json.total === 509);
    const vers = await req(BASE, 'GET', '/api/v2/admin/config', null, AUTH(ownerTok));
    check('old version retained, inactive — history is never overwritten', vers.json.versions.length >= 2 && vers.json.versions.some(v => v.version === 'v1' && !v.is_active));
    r = await req(BASE, 'POST', '/api/v2/admin/config', { config: clone, founder_decision_ref: 'phase3 test — restore ' + RUN }, AUTH(ownerTok));
    check('restore version created (v3) — the chain is append-only', r.status === 200 && r.json.version === 'v3');

    // ---------- M. SETTLE-ON-CONFIRM / RESERVATION / CANCEL / VENDOR MODE / HINDI ----------
    log('--- M. Points reservation, cancel, vendor stock mode, Hindi payload ---');
    const mCust = (await query("INSERT INTO customers (phone, name, created_via) VALUES ('9870001111','M Test','test') RETURNING id")).rows[0];
    await query("INSERT INTO points_ledger (customer_id, type, points, status) VALUES ($1,'earn_purchase',60,'available')", [mCust.id]);
    const mTokM = await signInPhone('9870001111'); // B-01 session for points orders
    const mOrder = (idem, points) => req(BASE, 'POST', '/api/v2/order', { idempotencyKey: idem, items: [{ pid: P300, qty: 3 }], fulfilment: 'pickup', name: 'M Test', phone: '9870001111', offers: { points }, testMode: true }, { Authorization: 'Bearer ' + mTokM });
    const m1 = await mOrder('m1-' + RUN, 50);
    const m1row = (await query('SELECT id FROM orders WHERE order_number = $1', [m1.json.order_number])).rows[0];
    const m1led = (await query('SELECT components FROM offers_ledger WHERE order_id = $1', [m1row.id])).rows[0];
    check('pending order reserves its promised points (50 under set-3 cap, founder points rule)', m1.status === 200 && m1led.components.points === 50, JSON.stringify(m1led && m1led.components));
    const m2 = await mOrder('m2-' + RUN, 50);
    const m2row = (await query('SELECT id FROM orders WHERE order_number = $1', [m2.json.order_number])).rows[0];
    const m2led = (await query('SELECT components FROM offers_ledger WHERE order_id = $1', [m2row.id])).rows[0];
    check('second pending order cannot re-spend reserved points (only 10 left)', m2.status === 200 && m2led.components.points === 10, JSON.stringify(m2led && m2led.components));
    await orders.cancelOrder(m1row.id, 'test-admin', { reason: 'test cancel' });
    const m1after = (await query('SELECT status_order FROM orders WHERE id = $1', [m1row.id])).rows[0];
    const m1ledgerN = (await query("SELECT COUNT(*)::int n FROM points_ledger WHERE order_id = $1", [m1row.id])).rows[0].n;
    check('cancel before confirm: order cancelled, no points rows ever written', m1after.status_order === 'cancelled' && m1ledgerN === 0);
    const ptsLib = require('../lib/points');
    const { query: q2 } = require('../lib/db');
    const reservedNow = await ptsLib.reservedPoints({ query: q2 }, mCust.id);
    check('cancel frees the reservation (only order 2 still reserves 10)', reservedNow === 10, 'reserved=' + reservedNow);
    await orders.verifyPayment(m2row.id, 'test-admin', { providerTxnRef: 'UPI-M-1' });
    const m2redeem = (await query("SELECT points FROM points_ledger WHERE order_id = $1 AND type = 'redeem'", [m2row.id])).rows[0];
    const m2earn = (await query("SELECT points, status FROM points_ledger WHERE order_id = $1 AND type = 'earn_purchase'", [m2row.id])).rows[0];
    check('confirm settles spend (-10) and earn (+30 available) together', m2redeem && m2redeem.points === -10 && m2earn && m2earn.points === 30 && m2earn.status === 'available');
    let cancelErr = null;
    try { await orders.cancelOrder(m2row.id, 'test-admin', {}); } catch (e) { cancelErr = e; }
    check('cancel after confirm is refused (refund path instead)', cancelErr && cancelErr.code === 'ALREADY_CONFIRMED');
    // vendor stock mode: zero counted stock must NOT block an order
    const cfgLib = require('../lib/config');
    const savedMode = process.env.AANGAN_STOCK_MODE;
    delete process.env.AANGAN_STOCK_MODE; cfgLib.clearCache();
    const vend = await orders.placeOrder({ idempotencyKey: 'vend-' + RUN, items: [{ pid: 'p003', qty: 2 }], fulfilment: 'pickup', name: 'Vendor Mode', phone: '9870002222', testMode: true });
    check('vendor stock mode: order succeeds with zero counted stock', !!(vend.order && vend.order.order_number), JSON.stringify(vend && vend.order && vend.order.order_number));
    process.env.AANGAN_STOCK_MODE = savedMode; cfgLib.clearCache();
    // Hindi payload
    const catH = await req(BASE, 'GET', '/api/v2/catalog');
    const hp = catH.json.products.find(p => p.pid === 'p001');
    check('catalog carries Hindi fields + spaces + ordered labelled images', !!hp.descriptionHi && !!hp.subtitleHi && Array.isArray(hp.spaces) && hp.spaces.length > 0 && Array.isArray(hp.images) && hp.images.length >= 2 && 'label' in hp.images[0]);
    const prodH = await req(BASE, 'GET', '/api/v2/product/gold-leaf-night');
    check('product page payload: Hindi + size/scale diagram paths', !!prodH.json.descriptionHi && prodH.json.sizeDiagram === '/img/g/size-3053.png' && prodH.json.scaleDiagram === '/img/g/scale-3053.png', JSON.stringify({ s: prodH.json.sizeDiagram }));
    // customer self-cancel (phone-verified, pre-confirm only)
    const m3 = await mOrder('m3-' + RUN, 0);
    r = await req(BASE, 'POST', '/api/v2/order-cancel', { orderNumber: m3.json.order_number, phone: '9899999999' });
    check('customer cancel with wrong phone -> 404, order untouched', r.status === 404);
    r = await req(BASE, 'POST', '/api/v2/order-cancel', { orderNumber: m3.json.order_number, phone: '9870001111' });
    const m3row = (await query('SELECT status_order FROM orders WHERE order_number = $1', [m3.json.order_number])).rows[0];
    check('customer cancel with matching phone cancels the pending order', r.status === 200 && m3row.status_order === 'cancelled');
    r = await req(BASE, 'POST', '/api/v2/order-cancel', { orderNumber: m2.json.order_number, phone: '9870001111' });
    check('customer cancel after confirm -> 409 (refund path only)', r.status === 409 && r.json.error.code === 'ALREADY_CONFIRMED');

    // ---------- N. FIX ROUND R6: v1 GONE / caps / expiry shortfall / preview ----------
    log('--- N. Fix round R6 (v1 disabled, caps=50, expiry shortfall, offers preview) ---');
    const mockRes = () => ({ code: 0, body: null, status(c) { this.code = c; return this; }, json(o) { this.body = o; } });
    const v1o = mockRes(); await require('../api/order.js')({ method: 'POST', body: {} }, v1o);
    const v1p = mockRes(); await require('../api/price.js')({ method: 'POST', body: {} }, v1p);
    check('v1 zombie endpoints disabled (410 Gone, no fake orders)', v1o.code === 410 && v1p.code === 410, `order=${v1o.code} price=${v1p.code}`);
    // Set-of-4 can now redeem points (cap was NULL -> 0 before the fix)
    const m4 = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'm4-' + RUN, items: [{ pid: P300, qty: 4 }], fulfilment: 'pickup', name: 'M Test', phone: '9870001111', offers: { points: 50 }, testMode: true }, { Authorization: 'Bearer ' + mTokM });
    const m4row = (await query('SELECT id FROM orders WHERE order_number = $1', [m4.json.order_number])).rows[0];
    const m4led = (await query('SELECT components FROM offers_ledger WHERE order_id = $1', [m4row.id])).rows[0];
    check('set-of-4 order redeems 50 points (cap fixed from 0)', m4.status === 200 && m4led.components.points === 50, JSON.stringify(m4led && m4led.components));
    await orders.cancelOrder(m4row.id, 'test-admin', { reason: 'test cleanup' });
    // Offers preview on /api/v2/price (signed-in) matches what placeOrder would apply
    const mTok = await signIn('9870001111');
    const prev = await req(BASE, 'POST', '/api/v2/price', { items: [{ pid: P300, qty: 3 }], fulfilment: 'pickup', offers: { points: 30 } }, { Authorization: 'Bearer ' + mTok });
    check('offers preview: points deduction 30 + payable 1169 shown before ordering',
      prev.status === 200 && prev.json.offersPreview && prev.json.offersPreview.pointsRs === 30 && prev.json.offersPreview.payableRs === 1169 && prev.json.setSavings === 151,
      JSON.stringify(prev.json && prev.json.offersPreview));
    // Reserved-points expiry shortfall: points expire while order is pending
    const sCust = (await query("INSERT INTO customers (phone, name, created_via) VALUES ('9870003333','S Test','test') RETURNING id")).rows[0];
    await query("INSERT INTO points_ledger (customer_id, type, points, status, expires_at) VALUES ($1,'earn_purchase',40,'available', now() + interval '1 hour')", [sCust.id]);
    const sTok = await signInPhone('9870003333');
    const s1 = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 's1-' + RUN, items: [{ pid: P300, qty: 3 }], fulfilment: 'pickup', name: 'S Test', phone: '9870003333', offers: { points: 40 }, testMode: true }, { Authorization: 'Bearer ' + sTok });
    const s1row = (await query('SELECT id FROM orders WHERE order_number = $1', [s1.json.order_number])).rows[0];
    await query("UPDATE points_ledger SET expires_at = now() - interval '1 hour' WHERE customer_id = $1 AND type = 'earn_purchase'", [sCust.id]);
    const sBalBefore = await ptsLib.buckets({ query: q2 }, sCust.id);
    await orders.verifyPayment(s1row.id, 'test-admin', { providerTxnRef: 'UPI-S-1' });
    const sRedeem = (await query("SELECT COUNT(*)::int n FROM points_ledger WHERE order_id = $1 AND type = 'redeem'", [s1row.id])).rows[0].n;
    const sAudit = (await query("SELECT COUNT(*)::int n FROM audit_log WHERE action = 'points.settle_shortfall' AND entity_id = $1", [String(s1row.id)])).rows[0].n;
    const sBalAfter = await ptsLib.buckets({ query: q2 }, sCust.id);
    check('expiry shortfall: expired promised points not debited, audited, balance never negative',
      sBalBefore.available === 0 && sRedeem === 0 && sAudit === 1 && sBalAfter.available >= 0,
      JSON.stringify({ before: sBalBefore.available, redeemRows: sRedeem, audit: sAudit, after: sBalAfter.available }));

    // ---------- O. COMPLETE-EDIT REGRESSIONS (2026-11-30) ----------
    log('--- O. Complete-edit regressions ---');
    const pointsLib = require('../lib/points');
    const offersLib = require('../lib/offers');
    await query('UPDATE inventory SET on_hand = 500 WHERE sku = $1', [sku300]);
    await query("INSERT INTO stock_movements (sku, type, qty_delta, actor, reason) VALUES ($1,'adjustment',490,'test-setup','section O stock')", [sku300]);
    // O1 FIFO residual leak (R7 major): expired lot ahead of a live lot must
    // NOT absorb a redemption; the live balance must really decrease.
    const fifoCust = (await query("INSERT INTO customers (phone, name) VALUES ('9871000001','FIFO Test') RETURNING id")).rows[0];
    await query(`INSERT INTO points_ledger (customer_id, type, points, status, expires_at, created_at)
                 VALUES ($1,'adjust',50,'available', now() - interval '1 day', now() - interval '46 days')`, [fifoCust.id]);
    await query(`INSERT INTO points_ledger (customer_id, type, points, status, expires_at, created_at)
                 VALUES ($1,'adjust',30,'available', now() + interval '44 days', now() - interval '1 day')`, [fifoCust.id]);
    const fifoBefore = await pointsLib.buckets(getPool(), fifoCust.id);
    check('O1a redeemable before spend = 30 (expired 50 does not count)', fifoBefore.purchaseAvailable === 30, JSON.stringify(fifoBefore));
    await query(`INSERT INTO points_ledger (customer_id, type, points, status)
                 VALUES ($1,'redeem',-30,'available')`, [fifoCust.id]);
    const fifoAfter = await pointsLib.buckets(getPool(), fifoCust.id);
    check('O1b after spending 30, redeemable = 0 (no double-spend through the dead lot)', fifoAfter.purchaseAvailable === 0, JSON.stringify(fifoAfter));
    // O2 negative points proposal can never invert into a surcharge (B-04).
    const negAlloc = offersLib.allocate({ points: -100 }, 50);
    check('O2 negative points allocate 0 (no inversion)', negAlloc.points === 0 && negAlloc.total === 0, JSON.stringify(negAlloc));
    // O3 guest (no session) cannot spend points (B-01).
    await signInPhone('9871000002');
    await query(`INSERT INTO points_ledger (customer_id, type, points, status, expires_at)
                 SELECT id,'adjust',50,'available', now() + interval '44 days' FROM customers WHERE phone='9871000002'`);
    r = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'o3-' + RUN, items: [{ pid: P300, qty: 3 }], fulfilment: 'pickup', name: 'Guest', phone: '9871000002', offers: { points: 50 }, testMode: true });
    check('O3 guest order with victim number gets ZERO points discount', r.json && r.json.offers && r.json.offers.applied && r.json.offers.applied.pointsRs === 0, JSON.stringify(r.json && r.json.offers));
    // O4 concurrent double-submit: 5 parallel same-key orders -> exactly 1 order, no 500 (B-06).
    const conc = await Promise.all([1, 2, 3, 4, 5].map(() =>
      req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'o4-' + RUN, items: [{ pid: P300, qty: 1 }], fulfilment: 'pickup', name: 'Conc', phone: '9871000003', testMode: true })));
    const concNums = new Set(conc.map(c => c.json && c.json.order_number));
    check('O4 5 parallel same-key submits -> 1 order, no 500s', conc.every(c => c.status === 200) && concNums.size === 1, conc.map(c => c.status).join(','));
    // O5 client-sent testMode ignored without the env flag (B-02).
    const savedEnv = process.env.AANGAN_ALLOW_TEST_MODE;
    delete process.env.AANGAN_ALLOW_TEST_MODE;
    const tmOrder = await orders.placeOrder({ idempotencyKey: 'o5-' + RUN, items: [{ pid: P300, qty: 1 }], fulfilment: 'pickup', name: 'TM', phone: '9871000004', testMode: true }, { actor: 'test' });
    process.env.AANGAN_ALLOW_TEST_MODE = savedEnv;
    const tmRow = tmOrder.order;
    check('O5 body testMode ignored without AANGAN_ALLOW_TEST_MODE env', tmRow.test_mode === false, JSON.stringify(tmRow));
    // O6 webhook: payment.authorized never verifies; missing amount rejected (B-09).
    const o6 = await orders.placeOrder({ idempotencyKey: 'o6-' + RUN, items: [{ pid: P300, qty: 1 }], fulfilment: 'pickup', name: 'WH', phone: '9871000005', testMode: true }, { actor: 'test' });
    const whLib = require('../lib/webhooks');
    const whEvent = async (eventId, payload) => {
      const rec = await whLib.ingest({ provider: 'payment', eventId, rawBody: JSON.stringify(payload), signatureValid: true });
      await whLib.processPayment(rec.id, payload, orders.verifyPayment);
    };
    await whEvent('o6-auth-' + RUN, { event_id: 'o6-auth-' + RUN, type: 'payment.authorized', order_number: o6.order.order_number, amount_paise: 45000 });
    let o6Row = (await query('SELECT status_payment FROM orders WHERE id = $1', [o6.order.id])).rows[0];
    check('O6a payment.authorized does NOT verify the order', o6Row.status_payment === 'pending', JSON.stringify(o6Row));
    await whEvent('o6-noamt-' + RUN, { event_id: 'o6-noamt-' + RUN, type: 'payment.captured', order_number: o6.order.order_number });
    o6Row = (await query('SELECT status_payment FROM orders WHERE id = $1', [o6.order.id])).rows[0];
    check('O6b payment.captured without amount is rejected', o6Row.status_payment === 'pending', JSON.stringify(o6Row));
    await whEvent('o6-ok-' + RUN, { event_id: 'o6-ok-' + RUN, type: 'payment.captured', order_number: o6.order.order_number, amount_paise: 45000 });
    o6Row = (await query('SELECT status_payment FROM orders WHERE id = $1', [o6.order.id])).rows[0];
    check('O6c payment.captured with exact amount verifies', o6Row.status_payment === 'paid', JSON.stringify(o6Row));
    // O7 unpaid order cannot advance fulfilment (B-11).
    const o7 = await orders.placeOrder({ idempotencyKey: 'o7-' + RUN, items: [{ pid: P300, qty: 1 }], fulfilment: 'pickup', name: 'Unpaid', phone: '9871000006', testMode: true }, { actor: 'test' });
    let o7Blocked = false;
    try { await orders.advanceFulfilment(o7.order.id, 'packed', { actor: 'test' }); } catch (e) { o7Blocked = e.code === 'NOT_CONFIRMED'; }
    check('O7 unpaid order cannot be packed (fulfilment guard)', o7Blocked);
    // O8 partial refunds: cumulative cap + proportional points (B-07).
    const o8Tok = await signInPhone('9871000007');
    await query(`INSERT INTO points_ledger (customer_id, type, points, status, expires_at)
                 SELECT id,'adjust',50,'available', now() + interval '44 days' FROM customers WHERE phone='9871000007'`);
    const o8 = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'o8-' + RUN, items: [{ pid: P300, qty: 3 }], fulfilment: 'pickup', name: 'Partial', phone: '9871000007', offers: { points: 50 }, testMode: true }, { Authorization: 'Bearer ' + o8Tok });
    const o8Id = (await query('SELECT id FROM orders WHERE order_number = $1', [o8.json.order_number])).rows[0].id;
    await orders.verifyPayment(o8Id, { amountPaise: o8.json.total_paise }, { actor: 'test' });
    const o8Cust = (await query("SELECT id FROM customers WHERE phone='9871000007'")).rows[0];
    await orders.refundOrder(o8Id, 'test', { amountRs: 300 }); // partial
    const o8Earn = (await query("SELECT COALESCE(SUM(points),0)::int s FROM points_ledger WHERE customer_id=$1 AND type='earn_purchase' AND order_id=$2", [o8Cust.id, o8Id])).rows[0].s;
    const o8Void = (await query("SELECT COALESCE(SUM(points),0)::int s FROM points_ledger WHERE customer_id=$1 AND type='void_refund' AND order_id=$2", [o8Cust.id, o8Id])).rows[0].s;
    check('O8a partial refund reverses earn and restores redeem proportionally', o8Earn === 30 && o8Void !== 0, 'earn=' + o8Earn + ' void=' + o8Void);
    let o8Cap = false;
    try { await orders.refundOrder(o8Id, 'test', { amountRs: 5000 }); } catch (e) { o8Cap = /cannot exceed the remaining/.test(e.message); }
    check('O8b refund above remaining total is refused (cumulative cap)', o8Cap);
    // O9 admin login lockout (S-01): 5 wrong tries -> 429.
    let o9Status = 0;
    for (let i = 0; i < 6; i++) { const lr = await req(BASE, 'POST', '/api/v2/admin/login', { email: 'lockme-' + RUN + '@test.local', password: 'wrong-' + i }); o9Status = lr.status; }
    check('O9 admin login locks after 5 failed attempts (429)', o9Status === 429, 'status=' + o9Status);
    // O10 config validation rejects a broken price card (B-17).
    const cfgNow2 = await req(BASE, 'GET', '/api/v2/admin/config', null, AUTH(ownerTok));
    const badCfg = JSON.parse(JSON.stringify(cfgNow2.json.active_config));
    badCfg.single_pot.regular.selling_price = -5;
    r = await req(BASE, 'POST', '/api/v2/admin/config', { config: badCfg, founderDecisionRef: 'o10 test' }, AUTH(ownerTok));
    check('O10 config with negative price is refused', r.status === 400, 'status=' + r.status);
    // O11 per-pot price edit API (A1) + restore.
    const o11Prod = (await query("SELECT id, price_paise FROM products WHERE public_pid='p020'")).rows[0];
    r = await req(BASE, 'POST', '/api/v2/admin/products', { action: 'price', productId: o11Prod.id, priceRs: 475, reason: 'o11 test edit' }, AUTH(ownerTok));
    const o11After = (await query('SELECT price_paise, mrp_paise FROM products WHERE id=$1', [o11Prod.id])).rows[0];
    check('O11 per-pot price edit works (MRP synced, no fake strike-through)', r.status === 200 && Number(o11After.price_paise) === 47500 && Number(o11After.mrp_paise) === 47500, JSON.stringify(o11After));
    await req(BASE, 'POST', '/api/v2/admin/products', { action: 'price', productId: o11Prod.id, priceRs: o11Prod.price_paise / 100, reason: 'o11 test restore' }, AUTH(ownerTok));
    // O12 manual points correction API (A5).
    r = await req(BASE, 'POST', '/api/v2/admin/customers', { action: 'adjust_points', customerId: o8Cust.id, points: 15, reason: 'o12 test correction' }, AUTH(ownerTok));
    check('O12 admin points correction adds 15 with reason', r.status === 200 && r.json.ok === true, JSON.stringify(r.json));
    // O13 pending-order expiry sweeper (F-01): 8-day-old pending order cancels.
    const o13 = await orders.placeOrder({ idempotencyKey: 'o13-' + RUN, items: [{ pid: P300, qty: 1 }], fulfilment: 'pickup', name: 'Stale', phone: '9871000008', testMode: true }, { actor: 'test' });
    await query("UPDATE orders SET created_at = now() - interval '8 days' WHERE id = $1", [o13.order.id]);
    const sweepersLib = require('../lib/sweepers');
    const o13Res = await sweepersLib.pendingOrderExpiry({ apply: true });
    const o13Row = (await query('SELECT status_order FROM orders WHERE id = $1', [o13.order.id])).rows[0];
    check('O13 stale pending order auto-cancelled by sweeper', o13Res.count >= 1 && o13Row.status_order === 'cancelled', JSON.stringify(o13Row));
    // O14 oversized order refused (B-18): 201+ units.
    r = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'o14-' + RUN, items: [{ pid: P300, qty: 99 }, { pid: P3040, qty: 99 }, { pid: P300, qty: 99 }], fulfilment: 'pickup', name: 'Huge', phone: '9871000009', testMode: true });
    check('O14 order above 200 units refused', r.status === 400, 'status=' + r.status);

    // ---------- P. R8 FIX ROUND (2026-11-30) ----------
    log('--- P. R8 fixes (vendor-confirm, price-edit bill, replacement, dashboard, photos) ---');
    const cfgLibP = require('../lib/config');
    // P1 vendor-confirm flow (blocker 1): vendor mode must refuse payment
    // verify before the tick, accept after it, and stamp the stage.
    const savedModeP = process.env.AANGAN_STOCK_MODE;
    delete process.env.AANGAN_STOCK_MODE; cfgLibP.clearCache();
    const p1 = await orders.placeOrder({ idempotencyKey: 'p1-' + RUN, items: [{ pid: 'p003', qty: 1 }], fulfilment: 'pickup', name: 'P One', phone: '9871000010', testMode: true });
    let p1Err = null;
    try { await orders.verifyPayment(p1.order.id, 'test-admin', { providerTxnRef: 'UPI-P1' }); } catch (e) { p1Err = e; }
    check('P1a vendor mode: verify before vendor-confirm refused', !!p1Err && p1Err.code === 'VENDOR_CONFIRM_REQUIRED', p1Err && p1Err.message);
    await orders.vendorConfirm(p1.order.id, 'test-admin');
    const p1Stage = (await query('SELECT stage FROM fulfilment_tasks WHERE order_id = $1', [p1.order.id])).rows[0];
    check('P1b vendor-confirm stamps stage vendor_confirmed (enum)', !!p1Stage && p1Stage.stage === 'vendor_confirmed', JSON.stringify(p1Stage));
    await orders.verifyPayment(p1.order.id, 'test-admin', { providerTxnRef: 'UPI-P1' });
    const p1After = (await query('SELECT status_payment, status_order FROM orders WHERE id = $1', [p1.order.id])).rows[0];
    check('P1c verify after vendor-confirm succeeds (paid + confirmed)', p1After.status_payment === 'paid' && p1After.status_order === 'confirmed', JSON.stringify(p1After));
    process.env.AANGAN_STOCK_MODE = savedModeP; cfgLibP.clearCache();
    // P3 free replacement (blocker 3): Rs 0 linked order + replacement payment row.
    const p3 = await orders.createReplacement(p1.order.id, 'test-admin');
    const p3pay = (await query("SELECT method, amount_paise FROM payments WHERE order_id = $1", [p3.replacement.id])).rows[0];
    check('P3 free replacement creates Rs 0 order + replacement payment row', !!p3.replacement && Number(p3.replacement.total_paise) === 0 && !!p3pay && p3pay.method === 'replacement' && Number(p3pay.amount_paise) === 0, JSON.stringify(p3pay));
    // P7 refund-failed reopens the order (owner major).
    await orders.refundOrder(p1.order.id, 'test-admin', { scope: 'full' });
    const p7rf = (await query("SELECT id FROM refunds WHERE order_id = $1 AND status = 'initiated'", [p1.order.id])).rows[0];
    await orders.markRefundSent(p7rf.id, 'test-admin', { failed: true });
    const p7After = (await query('SELECT status_payment FROM orders WHERE id = $1', [p1.order.id])).rows[0];
    check('P7 failed refund returns order to paid (money never left)', p7After.status_payment === 'paid', JSON.stringify(p7After));
    // P6 dashboard panels carry the fields the UI renders (item 7).
    // (Dashboard hides test orders by design, so assert on shape: every
    // vendor_pending row must carry phone_snapshot — O5's non-test pending
    // order guarantees at least one row.)
    const dash = await req(BASE, 'GET', '/api/v2/admin/dashboard', null, AUTH(ownerTok));
    const dashRefund = (dash.json.refunds_pending || []).find(x => x.order_id === p1.order.id);
    const vp = dash.json.vendor_pending || [];
    check('P6 dashboard: failed refund visible with order_id+scope; vendor panel rows carry phone', !!dashRefund && dashRefund.status === 'failed' && !!dashRefund.scope && vp.length > 0 && vp.every(x => 'phone_snapshot' in x && x.phone_snapshot), JSON.stringify({ dashRefund, vpCount: vp.length, vp0: vp[0] }));
    // P2 per-pot price edit reaches the bill (blocker 2).
    const p2Prod = (await query("SELECT id FROM products WHERE public_pid = 'p001'")).rows[0];
    await req(BASE, 'POST', '/api/v2/admin/products', { action: 'price', productId: p2Prod.id, priceRs: 475, reason: 'p2 test edit' }, AUTH(ownerTok));
    const p2Price = await req(BASE, 'POST', '/api/v2/price', { items: [{ pid: 'p001', qty: 1 }], fulfilment: 'pickup', pincode: '' });
    const p2Order = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'p2-' + RUN, items: [{ pid: 'p001', qty: 1 }], fulfilment: 'pickup', name: 'P Two', phone: '9871000012', testMode: true });
    const p2Item = (await query('SELECT unit_price_paise FROM order_items WHERE order_id = (SELECT id FROM orders WHERE order_number = $1) AND product_id IS NOT NULL', [p2Order.json.order_number])).rows[0];
    check('P2 price edit 450->475 reaches price API + order bill + item snapshot', p2Price.json.goods === 475 && Number(p2Order.json.total && (p2Order.json.total.paise ?? p2Order.json.total * 100)) === 47500 && !!p2Item && Number(p2Item.unit_price_paise) === 47500, JSON.stringify({ goods: p2Price.json.goods, total: p2Order.json.total, item: p2Item }));
    await req(BASE, 'POST', '/api/v2/admin/products', { action: 'price', productId: p2Prod.id, priceRs: 450, reason: 'p2 test restore' }, AUTH(ownerTok));
    // P4 garbage qty on order endpoint -> 400, not 500 (developer minor).
    r = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'p4-' + RUN, items: [{ pid: P300, qty: 2 }, { pid: 'p003', qty: 'abc' }], fulfilment: 'pickup', name: 'P Four', phone: '9871000013', testMode: true });
    check('P4 order with garbage qty -> 400 VALIDATION (not 500)', r.status === 400, 'status=' + r.status + ' ' + JSON.stringify(r.json));
    // P5 second photo on same product (item 4): both land, slots differ.
    const p5a = await req(BASE, 'POST', '/api/v2/admin/products', { action: 'image', productId: p2Prod.id, fileRef: '/img/g/g-3030-1.webp', label: 'p5 first' }, AUTH(ownerTok));
    const p5b = await req(BASE, 'POST', '/api/v2/admin/products', { action: 'image', productId: p2Prod.id, fileRef: '/img/g/g-3030-2.webp', label: 'p5 second' }, AUTH(ownerTok));
    check('P5 two photos add to one product (auto slots, no crash)', p5a.status === 200 && p5b.status === 200 && p5a.json.image.slot !== p5b.json.image.slot, JSON.stringify({ a: p5a.json && p5a.json.image && p5a.json.image.slot, b: p5b.json && p5b.json.image && p5b.json.image.slot }));
    // P8 product add keeps kind + size (owner major).
    const p8 = await req(BASE, 'POST', '/api/v2/admin/products', { action: 'create', name: 'P8 Test Vase ' + RUN, priceRs: 450, kind: 'vase', sizePrinted: '30*15 CM', spaces: ['desk'] }, AUTH(ownerTok));
    const p8row = p8.json && p8.json.product;
    check('P8 new product keeps kind=vase + printed size + display size', !!p8row && p8row.kind === 'vase' && p8row.size_printed === '30*15 CM' && p8row.size_display === '30 × 15 cm', JSON.stringify(p8row && { kind: p8row.kind, sp: p8row.size_printed, sd: p8row.size_display }));
    if (p8row) await query("UPDATE products SET publication_status = 'hidden' WHERE id = $1", [p8row.id]);

    // ---------- Q. R9 FIX ROUND (2026-11-30) ----------
    log('--- Q. R9 fixes (failed-refund points restore, replacement guard, password change, cart fold, collection canonical) ---');
    const balOf = async (custId) => (await ptsLib.buckets({ query: q2 }, custId)).available;
    await query("UPDATE inventory SET on_hand = on_hand + 60 WHERE sku = $1", [sku300]);
    await query("INSERT INTO stock_movements (sku, type, qty_delta, actor, reason) VALUES ($1,'adjustment',60,'test-setup','Q section stock')", [sku300]);
    const mkPaidOrder = async (phone, key) => {
      const cust = (await query("INSERT INTO customers (phone, name, created_via) VALUES ($1,'Q Test','test') RETURNING id", [phone])).rows[0];
      const tok = await signInPhone(phone);
      const o = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: key + '-' + RUN, items: [{ pid: P300, qty: 3 }], fulfilment: 'pickup', name: 'Q Test', phone, testMode: true }, { Authorization: 'Bearer ' + tok });
      const row = (await query('SELECT id FROM orders WHERE order_number = $1', [o.json.order_number])).rows[0];
      await orders.verifyPayment(row.id, 'test-admin', { providerTxnRef: 'UPI-' + key });
      return { custId: cust.id, orderId: row.id };
    };
    // Q1 failed FULL refund restores earn lots (owner major: 30 pts -> 0).
    const q1 = await mkPaidOrder('9870004444', 'q1');
    const q1Bal0 = await balOf(q1.custId);
    await orders.refundOrder(q1.orderId, 'test-admin', { scope: 'full' });
    const q1BalRefunded = await balOf(q1.custId);
    const q1rf = (await query("SELECT id FROM refunds WHERE order_id = $1 AND status = 'initiated'", [q1.orderId])).rows[0];
    await orders.markRefundSent(q1rf.id, 'test-admin', { failed: true });
    const q1BalRestored = await balOf(q1.custId);
    const q1Pay = (await query('SELECT status_payment FROM orders WHERE id = $1', [q1.orderId])).rows[0];
    check('Q1 failed FULL refund restores earn points (30 -> 0 -> 30) + order back to paid',
      q1Bal0 === 30 && q1BalRefunded === 0 && q1BalRestored === 30 && q1Pay.status_payment === 'paid',
      JSON.stringify({ before: q1Bal0, refunded: q1BalRefunded, restored: q1BalRestored, pay: q1Pay.status_payment }));
    // Q1b re-refund after restore still reverses cleanly.
    await orders.refundOrder(q1.orderId, 'test-admin', { scope: 'full' });
    check('Q1b full refund again after restore -> balance 0 again', (await balOf(q1.custId)) === 0);
    // Q2 failed PARTIAL refund keeps the old correct behaviour.
    const q2o = await mkPaidOrder('9870005555', 'q2');
    await orders.refundOrder(q2o.orderId, 'test-admin', { scope: 'partial', amountRs: 599.5 });
    const q2BalPartial = await balOf(q2o.custId);
    const q2rf = (await query("SELECT id FROM refunds WHERE order_id = $1 AND status = 'initiated'", [q2o.orderId])).rows[0];
    await orders.markRefundSent(q2rf.id, 'test-admin', { failed: true });
    check('Q2 failed PARTIAL refund restores proportional points (30 -> 15 -> 30)',
      q2BalPartial === 15 && (await balOf(q2o.custId)) === 30, JSON.stringify({ partial: q2BalPartial }));
    // Q3 partial -> full -> full fails: standing partial keeps half reversed.
    const q3 = await mkPaidOrder('9870006666', 'q3');
    await orders.refundOrder(q3.orderId, 'test-admin', { scope: 'partial', amountRs: 599.5 });
    await orders.refundOrder(q3.orderId, 'test-admin', { scope: 'full' });
    const q3BalFull = await balOf(q3.custId);
    const q3rf = (await query("SELECT id FROM refunds WHERE order_id = $1 AND status = 'initiated' AND scope = 'full'", [q3.orderId])).rows[0];
    await orders.markRefundSent(q3rf.id, 'test-admin', { failed: true });
    const q3Pay = (await query('SELECT status_payment FROM orders WHERE id = $1', [q3.orderId])).rows[0];
    check('Q3 partial->full->failed-full: balance back to 15, order partially_refunded',
      q3BalFull === 0 && (await balOf(q3.custId)) === 15 && q3Pay.status_payment === 'partially_refunded',
      JSON.stringify({ full: q3BalFull, pay: q3Pay.status_payment }));
    // Q4 second free replacement refused; replacement-of-replacement allowed.
    const q4rep = await orders.createReplacement(q2o.orderId, 'test-admin');
    let q4Err = null;
    try { await orders.createReplacement(q2o.orderId, 'test-admin'); } catch (e) { q4Err = e; }
    const q4rep2 = await orders.createReplacement(q4rep.replacement.id, 'test-admin');
    check('Q4 second replacement on same order refused (REPLACEMENT_EXISTS); replacement order can get its own',
      !!q4Err && q4Err.code === 'REPLACEMENT_EXISTS' && !!q4rep2.replacement, q4Err && q4Err.message);
    // Q5 admin password change from the API (was script-only).
    const q5pwOld = 'Q5-old-pass-' + RUN, q5pwNew = 'Q5-new-pass-' + RUN;
    await query("INSERT INTO admin_users (name, email, password_hash, role) VALUES ('Q5 Admin', $1, $2, 'owner')", ['q5-' + RUN + '@test.local', bcrypt.hashSync(q5pwOld, 10)]);
    const q5loginA = await req(BASE, 'POST', '/api/v2/admin/login', { email: 'q5-' + RUN + '@test.local', password: q5pwOld });
    const q5loginB = await req(BASE, 'POST', '/api/v2/admin/login', { email: 'q5-' + RUN + '@test.local', password: q5pwOld });
    const q5TokA = q5loginA.json.token, q5TokB = q5loginB.json.token;
    const q5Wrong = await req(BASE, 'POST', '/api/v2/admin/change-password', { currentPassword: 'not-the-password', newPassword: q5pwNew }, AUTH(q5TokA));
    const q5Short = await req(BASE, 'POST', '/api/v2/admin/change-password', { currentPassword: q5pwOld, newPassword: 'short' }, AUTH(q5TokA));
    const q5Ok = await req(BASE, 'POST', '/api/v2/admin/change-password', { currentPassword: q5pwOld, newPassword: q5pwNew }, AUTH(q5TokA));
    const q5Bafter = await req(BASE, 'GET', '/api/v2/admin/overview', null, AUTH(q5TokB));
    const q5Aafter = await req(BASE, 'GET', '/api/v2/admin/overview', null, AUTH(q5TokA));
    const q5OldLogin = await req(BASE, 'POST', '/api/v2/admin/login', { email: 'q5-' + RUN + '@test.local', password: q5pwOld });
    const q5NewLogin = await req(BASE, 'POST', '/api/v2/admin/login', { email: 'q5-' + RUN + '@test.local', password: q5pwNew });
    check('Q5 password change: wrong current 401, short 400, ok 200, other session revoked, old pw dead, new pw works',
      q5Wrong.status === 401 && q5Short.status === 400 && q5Ok.status === 200 && q5Bafter.status === 401 && q5Aafter.status === 200 && q5OldLogin.status === 401 && q5NewLogin.status === 200,
      JSON.stringify({ wrong: q5Wrong.status, short: q5Short.status, ok: q5Ok.status, sessB: q5Bafter.status, sessA: q5Aafter.status, old: q5OldLogin.status, neu: q5NewLogin.status }));
    // Q6 cart duplicate pid folds instead of 500 (UNIQUE constraint).
    await query("INSERT INTO customers (phone, name, created_via) VALUES ('9870007777','Q6 Test','test') ON CONFLICT (phone) DO NOTHING");
    const q6Tok = await signInPhone('9870007777');
    const q6 = await req(BASE, 'POST', '/api/v2/cart', { items: [{ pid: P300, qty: 60 }, { pid: P300, qty: 60 }] }, { Authorization: 'Bearer ' + q6Tok });
    const q6Item = q6.json && (q6.json.items || []).find(i => i.pid === P300);
    check('Q6 cart duplicate pid folds to capped qty 99 (no 500)', q6.status === 200 && !!q6Item && Number(q6Item.qty) === 99, JSON.stringify({ status: q6.status, item: q6Item }));
    // Q7 collection page canonical is /c/<slug>. Phase 1 M6 (2026-12-05):
    // unknown slug is a REAL 404 now (was a soft-404 200 with /shop
    // canonical — user-test M6). DB-down still falls back to 200.
    const q7 = await req(BASE, 'GET', '/c/black-gold');
    const q7bad = await req(BASE, 'GET', '/c/no-such-collection');
    check('Q7 /c/black-gold canonical is itself; unknown collection is a real 404',
      q7.status === 200 && q7.text.includes('rel="canonical" id="canon" href="https://aangan-store-v2.vercel.app/c/black-gold"') &&
      q7bad.status === 404,
      JSON.stringify({ q7: q7.status, q7bad: q7bad.status }));
    // Q7b (Phase 1 M6): known product slug serves 200 with exactly one
    // JSON-LD block; unknown slug is a real 404 (was soft-404 200).
    const q7cat = await req(BASE, 'GET', '/api/v2/catalog');
    const q7slug = q7cat.json && q7cat.json.products && q7cat.json.products[0] && q7cat.json.products[0].slug;
    const q7p = await req(BASE, 'GET', '/p/' + q7slug);
    const q7pbad = await req(BASE, 'GET', '/p/no-such-pot-xyz');
    const q7ld = (q7p.text.match(/<script type="application\/ld\+json">/g) || []).length;
    check('Q7b /p/<known> 200 with 1 JSON-LD; /p/<unknown> real 404',
      q7p.status === 200 && q7ld === 1 && q7pbad.status === 404,
      JSON.stringify({ slug: q7slug, ok: q7p.status, ld: q7ld, bad: q7pbad.status }));

    // ---------- R. R17 FIX ROUND (BugHunter findings, 2026-11-30) ----------
    log('--- R. R17 fixes (OTP parallel replay, referral race, polyglot upload, fileRef allowlist, price cap) ---');
    // R1 (MAJOR, hunt-race-condition): 5 parallel verifies with ONE code must
    // mint exactly ONE session; the other four get a clean 401.
    const r1Phone = '9871112223';
    const r1rc = await req(BASE, 'POST', '/api/v2/auth/request-code', { phone: r1Phone });
    const r1Code = r1rc.json && r1rc.json.devCode;
    const r1Results = await Promise.all([1, 2, 3, 4, 5].map(() =>
      req(BASE, 'POST', '/api/v2/auth/verify', { phone: r1Phone, code: r1Code })));
    const r1Wins = r1Results.filter(x => x.status === 200);
    const r1Cust = (await query('SELECT id FROM customers WHERE phone = $1', [r1Phone])).rows[0];
    const r1Sessions = r1Cust ? (await query('SELECT count(*)::int AS n FROM customer_sessions WHERE customer_id = $1', [r1Cust.id])).rows[0].n : -1;
    check('R1 OTP parallel replay: 5 parallel verify -> exactly 1 session, 4x401',
      !!r1Code && r1Wins.length === 1 && r1Results.filter(x => x.status === 401).length === 4 && r1Sessions === 1,
      JSON.stringify({ statuses: r1Results.map(x => x.status), sessions: r1Sessions }));
    // R2 sequential single-use still holds after the winner consumed the code.
    const r2 = await req(BASE, 'POST', '/api/v2/auth/verify', { phone: r1Phone, code: r1Code });
    check('R2 consumed code cannot be reused sequentially (401)', r2.status === 401, 'status=' + r2.status);
    // R3 expired code is refused even when the digits are right.
    const r3Phone = '9871112224';
    const r3rc = await req(BASE, 'POST', '/api/v2/auth/request-code', { phone: r3Phone });
    await query("UPDATE customer_login_codes SET expires_at = now() - interval '1 minute' WHERE phone = $1 AND consumed_at IS NULL", [r3Phone]);
    const r3 = await req(BASE, 'POST', '/api/v2/auth/verify', { phone: r3Phone, code: r3rc.json && r3rc.json.devCode });
    check('R3 expired code -> 401', r3.status === 401, 'status=' + r3.status);
    // R4 attempt cap: 5 wrong guesses lock the code — the right code then fails too.
    const r4Phone = '9871112225';
    const r4rc = await req(BASE, 'POST', '/api/v2/auth/request-code', { phone: r4Phone });
    const r4Real = r4rc.json && r4rc.json.devCode;
    const r4Wrong = r4Real === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await req(BASE, 'POST', '/api/v2/auth/verify', { phone: r4Phone, code: r4Wrong });
    const r4 = await req(BASE, 'POST', '/api/v2/auth/verify', { phone: r4Phone, code: r4Real });
    check('R4 attempt cap: after 5 wrong guesses even the right code -> 401', r4.status === 401, 'status=' + r4.status);
    // R5 referral-code race: parallel first-time creation returns ONE stable
    // code for everyone (no 500, no duplicate rows).
    const customerAuth = require('../lib/customerAuth');
    const r5Cust = (await query("INSERT INTO customers (phone, name, created_via) VALUES ('9871112226','R5 Race','test') RETURNING id")).rows[0];
    const r5Codes = await Promise.all([1, 2, 3, 4, 5].map(() => customerAuth.getOrCreateReferralCode(r5Cust.id)));
    const r5Rows = (await query('SELECT count(*)::int AS n FROM referral_codes WHERE customer_id = $1', [r5Cust.id])).rows[0].n;
    check('R5 referral race: 5 parallel creations -> one stable code, one row',
      new Set(r5Codes).size === 1 && r5Rows === 1, JSON.stringify({ codes: r5Codes, rows: r5Rows }));
    // R6 polyglot upload: PNG magic + script after IEND, and script inside the
    // bytes, are both rejected; a clean PNG still uploads.
    const r6PngBuf = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
    const r6Poly = 'data:image/png;base64,' + Buffer.concat([r6PngBuf, Buffer.from('<script>alert(1)</script>')]).toString('base64');
    const r6PolyUp = await req(BASE, 'POST', '/api/v2/admin/uploads', { dataUrl: r6Poly }, AUTH(ownerTok));
    const r6ScriptInside = 'data:image/png;base64,' + Buffer.concat([r6PngBuf.slice(0, 20), Buffer.from('<?php system($_GET[1]); ?>'), r6PngBuf.slice(20)]).toString('base64');
    const r6ScriptUp = await req(BASE, 'POST', '/api/v2/admin/uploads', { dataUrl: r6ScriptInside }, AUTH(ownerTok));
    const r6CleanUp = await req(BASE, 'POST', '/api/v2/admin/uploads', { dataUrl: 'data:image/png;base64,' + r6PngBuf.toString('base64') }, AUTH(ownerTok));
    check('R6 polyglot/script uploads -> 400; clean PNG -> 200',
      r6PolyUp.status === 400 && r6ScriptUp.status === 400 && r6CleanUp.status === 200,
      JSON.stringify({ poly: r6PolyUp.status, script: r6ScriptUp.status, clean: r6CleanUp.status }));
    // R7 fileRef allowlist: dangerous schemes and protocol-relative refs are
    // refused; a normal site path still works.
    const r7Prod = (await query('SELECT id FROM products ORDER BY public_pid LIMIT 1')).rows[0];
    const r7Js = await req(BASE, 'POST', '/api/v2/admin/products', { action: 'image', productId: r7Prod.id, fileRef: 'javascript:alert(1)', label: 'r7 js' }, AUTH(ownerTok));
    const r7Data = await req(BASE, 'POST', '/api/v2/admin/products', { action: 'image', productId: r7Prod.id, fileRef: 'data:text/html,<b>x</b>', label: 'r7 data' }, AUTH(ownerTok));
    const r7ProtoRel = await req(BASE, 'POST', '/api/v2/admin/products', { action: 'image', productId: r7Prod.id, fileRef: '//evil.example/x.png', label: 'r7 pr' }, AUTH(ownerTok));
    const r7Ok = await req(BASE, 'POST', '/api/v2/admin/products', { action: 'image', productId: r7Prod.id, fileRef: '/img/g/g-3030-1.webp', label: 'r7 ok' }, AUTH(ownerTok));
    check('R7 fileRef allowlist: javascript:/data://// -> 400; site path -> 200',
      r7Js.status === 400 && r7Data.status === 400 && r7ProtoRel.status === 400 && r7Ok.status === 200,
      JSON.stringify({ js: r7Js.status, data: r7Data.status, protoRel: r7ProtoRel.status, ok: r7Ok.status }));
    // R8 price upper cap (Rs 10,000): typo-scale prices refused, boundary
    // allowed, original price restored after.
    const r8Before = (await query('SELECT price_paise FROM products WHERE id = $1', [r7Prod.id])).rows[0];
    const r8Huge = await req(BASE, 'POST', '/api/v2/admin/products', { action: 'price', productId: r7Prod.id, priceRs: 999999, reason: 'r8 cap test' }, AUTH(ownerTok));
    const r8Over = await req(BASE, 'POST', '/api/v2/admin/products', { action: 'price', productId: r7Prod.id, priceRs: 10001, reason: 'r8 cap test' }, AUTH(ownerTok));
    const r8Edge = await req(BASE, 'POST', '/api/v2/admin/products', { action: 'price', productId: r7Prod.id, priceRs: 10000, reason: 'r8 cap test' }, AUTH(ownerTok));
    const r8Mid = (await query('SELECT price_paise FROM products WHERE id = $1', [r7Prod.id])).rows[0];
    await req(BASE, 'POST', '/api/v2/admin/products', { action: 'price', productId: r7Prod.id, priceRs: Number(r8Before.price_paise) / 100, reason: 'r8 restore' }, AUTH(ownerTok));
    const r8After = (await query('SELECT price_paise FROM products WHERE id = $1', [r7Prod.id])).rows[0];
    check('R8 price cap Rs 10,000: 999999 + 10001 -> 400, 10000 -> 200, restored',
      r8Huge.status === 400 && r8Over.status === 400 && r8Edge.status === 200 && Number(r8Mid.price_paise) === 1000000 && Number(r8After.price_paise) === Number(r8Before.price_paise),
      JSON.stringify({ huge: r8Huge.status, over: r8Over.status, edge: r8Edge.status, mid: r8Mid.price_paise, after: r8After.price_paise, before: r8Before.price_paise }));

    // ---------- S. R19 FIX ROUND (2026-12-02) ----------
    log('--- S. R19 fixes (coupon admin raasta, offers 400, model search, failed-full-refund rollback) ---');
    // S1 admin coupon create + list.
    const sCouponCode = 'S19' + RUN.toUpperCase().slice(-4);
    const sCreate = await req(BASE, 'POST', '/api/v2/admin/coupons', { code: sCouponCode, discountRs: 50, minGoodsRs: 0, usageCap: 5 }, AUTH(ownerTok));
    const sList = await req(BASE, 'GET', '/api/v2/admin/coupons', null, AUTH(ownerTok));
    const sFound = sList.json && (sList.json.coupons || []).find(c => c.code === sCouponCode);
    check('S1 admin coupon create -> 200 + list me dikhe (Rs 50, cap 5, used 0)',
      sCreate.status === 200 && !!sFound && sFound.discount_rs === 50 && sFound.usage_cap === 5 && sFound.used_count === 0 && sFound.active === true,
      JSON.stringify({ create: sCreate.status, found: sFound }));
    // S2 invalid coupon creates -> 400, kabhi 500 nahi.
    const sBadCode = await req(BASE, 'POST', '/api/v2/admin/coupons', { code: 'x!', discountRs: 50 }, AUTH(ownerTok));
    const sBoth = await req(BASE, 'POST', '/api/v2/admin/coupons', { code: 'S19BOTH', discountRs: 50, discountPercent: 10 }, AUTH(ownerTok));
    const sPct = await req(BASE, 'POST', '/api/v2/admin/coupons', { code: 'S19PCT', discountPercent: 150 }, AUTH(ownerTok));
    const sDup = await req(BASE, 'POST', '/api/v2/admin/coupons', { code: sCouponCode, discountRs: 10 }, AUTH(ownerTok));
    const sNoAuth = await req(BASE, 'POST', '/api/v2/admin/coupons', { code: 'S19NOAUTH', discountRs: 10 });
    check('S2 invalid coupon creates -> 400 (bad code / both discounts / pct>100 / duplicate); no session -> 401',
      sBadCode.status === 400 && sBoth.status === 400 && sPct.status === 400 && sDup.status === 400 && sNoAuth.status === 401,
      JSON.stringify({ bad: sBadCode.status, both: sBoth.status, pct: sPct.status, dup: sDup.status, noAuth: sNoAuth.status }));
    // S3 coupon preview + order applies; used_count badhta hai. (Set of 3,
    // goods Rs 1,199 — ROLLING-5 allowance covers the Rs 50 coupon.)
    const sPrev = await req(BASE, 'POST', '/api/v2/price', { items: [{ pid: P300, qty: 3 }], fulfilment: 'pickup', offers: { couponCode: sCouponCode } });
    const sOrder = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 's3-' + RUN, items: [{ pid: P300, qty: 3 }], fulfilment: 'pickup', name: 'S Test', phone: '9833333333', offers: { couponCode: sCouponCode }, testMode: true });
    const sUsed = (await query('SELECT used_count FROM coupons WHERE code = $1', [sCouponCode])).rows[0];
    check('S3 admin-made coupon bag me lage: preview couponRs 50, order total Rs 1149, used_count 1',
      sPrev.status === 200 && sPrev.json.offersPreview && sPrev.json.offersPreview.couponRs === 50
        && sOrder.status === 200 && sOrder.json.total && sOrder.json.total.paise === 114900 && Number(sUsed.used_count) === 1,
      JSON.stringify({ prev: sPrev.json && sPrev.json.offersPreview, total: sOrder.json && sOrder.json.total, used: sUsed && sUsed.used_count }));
    // S4 coupon deactivate (update) -> preview me coupon 0.
    const sOff = await req(BASE, 'POST', '/api/v2/admin/coupons', { id: sFound.id, active: false }, AUTH(ownerTok));
    const sPrev2 = await req(BASE, 'POST', '/api/v2/price', { items: [{ pid: P300, qty: 3 }], fulfilment: 'pickup', offers: { couponCode: sCouponCode } });
    check('S4 coupon deactivate (edit) -> preview couponRs 0',
      sOff.status === 200 && sPrev2.status === 200 && sPrev2.json.offersPreview && sPrev2.json.offersPreview.couponRs === 0,
      JSON.stringify({ off: sOff.status, preview: sPrev2.json && sPrev2.json.offersPreview }));
    // S5 POST /admin/offers malformed body -> 400, kabhi 500 nahi.
    const sOffBadKey = await req(BASE, 'POST', '/api/v2/admin/offers', { key: 'bogus', paused: true }, AUTH(ownerTok));
    const sOffNoPaused = await req(BASE, 'POST', '/api/v2/admin/offers', { key: 'points_paused' }, AUTH(ownerTok));
    const sOffRaw = await req(BASE, 'POST', '/api/v2/admin/offers', null, AUTH(ownerTok), 'not-json{{{');
    check('S5 POST /admin/offers malformed -> 400 (bad key / missing paused / non-JSON body)',
      sOffBadKey.status === 400 && sOffNoPaused.status === 400 && sOffRaw.status === 400,
      JSON.stringify({ badKey: sOffBadKey.status, noPaused: sOffNoPaused.status, raw: sOffRaw.status }));
    // S6 catalog ?q= model number search (server-side; payload me model_id nahi).
    const sQ = await req(BASE, 'GET', '/api/v2/catalog?q=3030');
    const sQtext = sQ.text || '';
    const s3030 = (await query("SELECT public_pid FROM products WHERE model_id = '3030' LIMIT 1")).rows[0];
    check('S6 catalog ?q=3030 -> 3030 product mile; payload me model_id/sku nahi',
      sQ.status === 200 && sQ.json && sQ.json.products.some(p => p.pid === (s3030 && s3030.public_pid))
        && !sQtext.includes('model_id') && !sQtext.includes('"sku"'),
      JSON.stringify({ n: sQ.json && sQ.json.products.length, pid: s3030 && s3030.public_pid }));
    // S7 failed FULL refund rolls back stock + referral too (not only points).
    await query("UPDATE inventory SET on_hand = on_hand + 30 WHERE sku = $1", [sku300]);
    await query("INSERT INTO stock_movements (sku, type, qty_delta, actor, reason) VALUES ($1,'adjustment',30,'test-setup','S section stock')", [sku300]);
    const sReferrer = (await query("INSERT INTO customers (phone, name, created_via) VALUES ($1,'S Referrer','test') RETURNING id", ['9861111111'])).rows[0];
    await query('INSERT INTO referral_codes (customer_id, code) VALUES ($1,$2)', [sReferrer.id, 'SREF' + RUN.toUpperCase()]);
    const sPhone = '9862222222';
    await query("INSERT INTO customers (phone, name, created_via) VALUES ($1,'S Referee','test')", [sPhone]);
    const s7Tok = await signInPhone(sPhone);
    const sOrd = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 's7-' + RUN, items: [{ pid: P300, qty: 3 }], fulfilment: 'pickup', name: 'S Referee', phone: sPhone, offers: { referralCode: 'SREF' + RUN.toUpperCase() }, testMode: true }, { Authorization: 'Bearer ' + s7Tok });
    const sOrdRow = (await query('SELECT id FROM orders WHERE order_number = $1', [sOrd.json.order_number])).rows[0];
    await orders.verifyPayment(sOrdRow.id, 'test-admin', { providerTxnRef: 'UPI-s7' });
    const sHandPaid = Number((await query('SELECT on_hand FROM inventory WHERE sku = $1', [sku300])).rows[0].on_hand);
    const sRefPaid = (await query('SELECT status FROM referrals WHERE order_id = $1', [sOrdRow.id])).rows[0];
    await orders.refundOrder(sOrdRow.id, 'test-admin', { scope: 'full' });
    const sHandRefunded = Number((await query('SELECT on_hand FROM inventory WHERE sku = $1', [sku300])).rows[0].on_hand);
    const sRefVoid = (await query('SELECT status FROM referrals WHERE order_id = $1', [sOrdRow.id])).rows[0];
    const sRf = (await query("SELECT id FROM refunds WHERE order_id = $1 AND status = 'initiated'", [sOrdRow.id])).rows[0];
    await orders.markRefundSent(sRf.id, 'test-admin', { failed: true });
    const sHandRestored = Number((await query('SELECT on_hand FROM inventory WHERE sku = $1', [sku300])).rows[0].on_hand);
    const sRefRestored = (await query('SELECT status FROM referrals WHERE order_id = $1', [sOrdRow.id])).rows[0];
    const sPayRestored = (await query('SELECT status_payment FROM orders WHERE id = $1', [sOrdRow.id])).rows[0];
    check('S7 failed FULL refund: stock back-out + referral restore + order paid (phantom stock nahi)',
      sRefPaid && sRefPaid.status === 'discount_applied' && sHandRefunded === sHandPaid + 3 && sRefVoid && sRefVoid.status === 'void'
        && sHandRestored === sHandPaid && sRefRestored && sRefRestored.status === 'discount_applied' && sPayRestored.status_payment === 'paid',
      JSON.stringify({ paid: sHandPaid, refunded: sHandRefunded, restored: sHandRestored, refPaid: sRefPaid && sRefPaid.status, refVoid: sRefVoid && sRefVoid.status, refRestored: sRefRestored && sRefRestored.status, pay: sPayRestored.status_payment }));

    // ---------- T. R20 FIX ROUND (2026-12-02) ----------
    log('--- T. R20 fixes (coupon non-UUID 400, DELETE 405, bag-first validation) ---');
    // T1 coupon update with non-UUID id -> clean 400 VALIDATION, never 500,
    // and the Postgres SQLSTATE (22P02) never appears in the response body.
    const tBadId = await req(BASE, 'POST', '/api/v2/admin/coupons', { id: 'not-a-uuid', active: false }, AUTH(ownerTok));
    const tBadId2 = await req(BASE, 'POST', '/api/v2/admin/coupons', { id: 12345, active: false }, AUTH(ownerTok));
    check('T1 coupon update non-UUID id -> 400 VALIDATION, body me 22P02 nahi',
      tBadId.status === 400 && tBadId.json && tBadId.json.error && tBadId.json.error.code === 'VALIDATION'
        && !(tBadId.text || '').includes('22P02')
        && tBadId2.status === 400 && !(tBadId2.text || '').includes('22P02'),
      JSON.stringify({ s1: tBadId.status, code: tBadId.json && tBadId.json.error && tBadId.json.error.code, s2: tBadId2.status }));
    // T2 a well-formed but unknown UUID -> 404 (not 500): the UUID path works.
    const tGhost = await req(BASE, 'POST', '/api/v2/admin/coupons', { id: '00000000-0000-4000-8000-000000000000', active: false }, AUTH(ownerTok));
    check('T2 coupon update unknown UUID -> 404, 500 nahi',
      tGhost.status === 404 && !(tGhost.text || '').includes('22P02'),
      JSON.stringify({ status: tGhost.status, body: (tGhost.text || '').slice(0, 120) }));
    // T3 DELETE/PUT/PATCH on coupons -> 405 (was 404).
    const tDel = await req(BASE, 'DELETE', '/api/v2/admin/coupons', null, AUTH(ownerTok));
    const tPut = await req(BASE, 'PUT', '/api/v2/admin/coupons', { id: 'x' }, AUTH(ownerTok));
    const tPatch = await req(BASE, 'PATCH', '/api/v2/admin/coupons', { id: 'x' }, AUTH(ownerTok));
    check('T3 DELETE/PUT/PATCH /admin/coupons -> 405 (404 nahi)',
      tDel.status === 405 && tPut.status === 405 && tPatch.status === 405,
      JSON.stringify({ del: tDel.status, put: tPut.status, patch: tPatch.status }));
    // T4 validation order: empty bag is reported BEFORE the name error.
    const tEmptyBag = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 't4a-' + RUN, items: [], fulfilment: 'pickup', testMode: true });
    const tNoName = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 't4b-' + RUN, items: [{ pid: P300, qty: 1 }], fulfilment: 'pickup', phone: '9811111111', testMode: true });
    check('T4 empty bag -> bag error pehle (name error nahi); bag sahi + name missing -> name error',
      tEmptyBag.status === 400 && tEmptyBag.json && /bag/i.test(tEmptyBag.json.error.message || '')
        && tNoName.status === 400 && tNoName.json && /name/i.test(tNoName.json.error.message || ''),
      JSON.stringify({ empty: tEmptyBag.json && tEmptyBag.json.error && tEmptyBag.json.error.message, noName: tNoName.json && tNoName.json.error && tNoName.json.error.message }));

    // ---------- U. PHASE-3 PERFECTION ROUND (2026-12-02) ----------
    log('--- U. Phase-3 fixes (creator accrual, coupon restore, pickup, preview pause, admin tools) ---');
    // U1 creator commission accrues at confirm (6% of goods after discount),
    // born pending_approval; full refund reverses it; failed refund restores it.
    const uCreatorCust = (await query("INSERT INTO customers (phone, name, created_via) VALUES ($1,'U Creator','test') RETURNING id", ['9871111111'])).rows[0];
    const uCode = 'UCRE' + RUN.toUpperCase().slice(-4);
    const uCreator = (await query("INSERT INTO creators (customer_id, status, unique_code) VALUES ($1,'approved',$2) RETURNING id", [uCreatorCust.id, uCode])).rows[0];
    await query("UPDATE inventory SET on_hand = on_hand + 30 WHERE sku = $1", [sku300]);
    const uOrd = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'u1-' + RUN, items: [{ pid: P300, qty: 3 }], fulfilment: 'pickup', name: 'U Buyer', phone: '9872222222', creatorCode: uCode, testMode: true });
    const uOrdRow = (await query('SELECT id, goods_paise, discount_paise FROM orders WHERE order_number = $1', [uOrd.json.order_number])).rows[0];
    const uBefore = (await query('SELECT COUNT(*)::int AS n FROM commission_ledger WHERE order_id = $1', [uOrdRow.id])).rows[0];
    await orders.verifyPayment(uOrdRow.id, 'test-admin', { providerTxnRef: 'UPI-u1' });
    const uComm = (await query('SELECT * FROM commission_ledger WHERE order_id = $1', [uOrdRow.id])).rows[0];
    const uExpectPaise = Math.floor((Number(uOrdRow.goods_paise) - Number(uOrdRow.discount_paise)) * 6 / 100);
    await orders.refundOrder(uOrdRow.id, 'test-admin', { scope: 'full' });
    const uCommRev = (await query('SELECT status FROM commission_ledger WHERE order_id = $1', [uOrdRow.id])).rows[0];
    const uRf = (await query("SELECT id FROM refunds WHERE order_id = $1 AND status = 'initiated'", [uOrdRow.id])).rows[0];
    await orders.markRefundSent(uRf.id, 'test-admin', { failed: true });
    const uCommBack = (await query('SELECT status FROM commission_ledger WHERE order_id = $1', [uOrdRow.id])).rows[0];
    check('U1 creator accrual: confirm par 6% pending_approval row; full refund -> reversed; failed refund -> wapas pending_approval',
      uBefore.n === 0 && !!uComm && uComm.status === 'pending_approval' && Number(uComm.amount_paise) === uExpectPaise && uComm.creator_id === uCreator.id
        && uCommRev.status === 'reversed' && uCommBack.status === 'pending_approval',
      JSON.stringify({ before: uBefore.n, amount: uComm && uComm.amount_paise, expect: uExpectPaise, rev: uCommRev && uCommRev.status, back: uCommBack && uCommBack.status }));
    // U2 full refund gives the coupon use back (cancel jaisa); failed refund re-consumes.
    const uCoupon = 'UCPN' + RUN.toUpperCase().slice(-4);
    await req(BASE, 'POST', '/api/v2/admin/coupons', { code: uCoupon, discountRs: 50, minGoodsRs: 0, usageCap: 5 }, AUTH(ownerTok));
    const uOrd2 = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'u2-' + RUN, items: [{ pid: P300, qty: 3 }], fulfilment: 'pickup', name: 'U Buyer2', phone: '9873333333', offers: { couponCode: uCoupon }, testMode: true });
    const uOrd2Row = (await query('SELECT id FROM orders WHERE order_number = $1', [uOrd2.json.order_number])).rows[0];
    await orders.verifyPayment(uOrd2Row.id, 'test-admin', { providerTxnRef: 'UPI-u2' });
    const uUsed1 = Number((await query('SELECT used_count FROM coupons WHERE code = $1', [uCoupon])).rows[0].used_count);
    await orders.refundOrder(uOrd2Row.id, 'test-admin', { scope: 'full' });
    const uUsed2 = Number((await query('SELECT used_count FROM coupons WHERE code = $1', [uCoupon])).rows[0].used_count);
    const uRf2 = (await query("SELECT id FROM refunds WHERE order_id = $1 AND status = 'initiated'", [uOrd2Row.id])).rows[0];
    await orders.markRefundSent(uRf2.id, 'test-admin', { failed: true });
    const uUsed3 = Number((await query('SELECT used_count FROM coupons WHERE code = $1', [uCoupon])).rows[0].used_count);
    check('U2 full refund coupon use wapas (1 -> 0); failed refund par dobara consume (0 -> 1)',
      uUsed1 === 1 && uUsed2 === 0 && uUsed3 === 1, JSON.stringify({ uUsed1, uUsed2, uUsed3 }));
    // U3 pickup order: shipped + delivered WITHOUT inventing a tracking ref.
    const uOrd3 = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'u3-' + RUN, items: [{ pid: P300, qty: 1 }], fulfilment: 'pickup', name: 'U Pickup', phone: '9874444444', testMode: true });
    const uOrd3Row = (await query('SELECT id FROM orders WHERE order_number = $1', [uOrd3.json.order_number])).rows[0];
    await orders.verifyPayment(uOrd3Row.id, 'test-admin', { providerTxnRef: 'UPI-u3' });
    await orders.submitQC(uOrd3Row.id, 'test-admin', { photoRefs: ['a', 'b', 'c'], packingEvidenceRef: 'pack', passed: true });
    for (const st of ['stock_verified', 'picking', 'qc_pending', 'packed', 'dispatch_ready', 'shipped', 'out_for_delivery', 'delivered'])
      await orders.advanceFulfilment(uOrd3Row.id, st, 'test-admin', {});
    const uShip = (await query('SELECT carrier, tracking_ref, delivered_at FROM shipments WHERE order_id = $1', [uOrd3Row.id])).rows[0];
    const uFul = (await query('SELECT status_fulfilment FROM orders WHERE id = $1', [uOrd3Row.id])).rows[0];
    check('U3 pickup: bina tracking-ref shipped->delivered; shipment row PICKUP + delivered_at',
      uFul.status_fulfilment === 'delivered' && !!uShip && uShip.tracking_ref === 'PICKUP' && !!uShip.delivered_at,
      JSON.stringify({ ful: uFul.status_fulfilment, ship: uShip }));
    // U3b delivery order still blocked without a real tracking ref.
    const uOrd3b = await req(BASE, 'POST', '/api/v2/order', { idempotencyKey: 'u3b-' + RUN, items: [{ pid: P300, qty: 1 }], fulfilment: 'india', name: 'U Ship', phone: '9875555555', pincode: '110001', address: '1 Test Street, Delhi', testMode: true });
    const uOrd3bRow = (await query('SELECT id FROM orders WHERE order_number = $1', [uOrd3b.json.order_number])).rows[0];
    await orders.verifyPayment(uOrd3bRow.id, 'test-admin', { providerTxnRef: 'UPI-u3b' });
    await orders.submitQC(uOrd3bRow.id, 'test-admin', { photoRefs: ['a', 'b', 'c'], packingEvidenceRef: 'pack', passed: true });
    for (const st of ['stock_verified', 'picking', 'qc_pending', 'packed', 'dispatch_ready'])
      await orders.advanceFulfilment(uOrd3bRow.id, st, 'test-admin', {});
    let uShipErr = null;
    try { await orders.advanceFulfilment(uOrd3bRow.id, 'shipped', 'test-admin', {}); } catch (e) { uShipErr = e; }
    check('U3b delivery order: bina tracking-ref dispatch blocked (VALIDATION)',
      !!uShipErr && uShipErr.code === 'VALIDATION', JSON.stringify({ err: uShipErr && uShipErr.message }));
    // U4 points-earn preview respects points_paused (bag jhootha vaada nahi karta).
    await query("INSERT INTO ops_state (key, value, updated_by) VALUES ('points_paused', $1, 'test') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify({ paused: true, reason: 'U4 test', by: 'test' })]);
    const uPrevPaused = await req(BASE, 'POST', '/api/v2/price', { items: [{ pid: P300, qty: 2 }], fulfilment: 'pickup' });
    await query("UPDATE ops_state SET value = $1 WHERE key = 'points_paused'", [JSON.stringify({ paused: false })]);
    const uPrevLive = await req(BASE, 'POST', '/api/v2/price', { items: [{ pid: P300, qty: 2 }], fulfilment: 'pickup' });
    check('U4 points preview: paused par earn 0, live par 20 (2 pots x 10)',
      uPrevPaused.json && uPrevPaused.json.pointsEarn === 0 && uPrevLive.json && uPrevLive.json.pointsEarn === 20,
      JSON.stringify({ paused: uPrevPaused.json && uPrevPaused.json.pointsEarn, live: uPrevLive.json && uPrevLive.json.pointsEarn }));
    // U5 admin tools: audit-log viewer + sweep run-now + CSV export + coupon stats.
    const uAudit = await req(BASE, 'GET', '/api/v2/admin/audit-log?limit=5', null, AUTH(ownerTok));
    const uSweep = await req(BASE, 'POST', '/api/v2/admin/sweep-run', {}, AUTH(ownerTok));
    const uCsv = await req(BASE, 'GET', '/api/v2/admin/export?kind=orders', null, AUTH(ownerTok));
    const uOffers = await req(BASE, 'GET', '/api/v2/admin/offers', null, AUTH(ownerTok));
    const uStat = uOffers.json && (uOffers.json.coupon_stats || []).find(c => c.code === uCoupon);
    check('U5 admin tools: audit-log rows, sweep-run ok, CSV header, coupon stats me U2 coupon',
      uAudit.status === 200 && uAudit.json.count > 0 && uSweep.status === 200 && uSweep.json.ok === true
        && uCsv.status === 200 && (uCsv.text || '').startsWith('order_number,') && !!uStat && uStat.redemptions >= 1,
      JSON.stringify({ audit: uAudit.status, n: uAudit.json && uAudit.json.count, sweep: uSweep.status, csv: (uCsv.text || '').slice(0, 30), stat: uStat }));
    // U6 catalog pricing exposes finderMidMax (config-driven finder bands).
    const uCat = await req(BASE, 'GET', '/api/v2/catalog');
    check('U6 catalog pricing.finderMidMax maujood (number)',
      uCat.status === 200 && uCat.json.pricing && typeof uCat.json.pricing.finderMidMax === 'number' && uCat.json.pricing.finderMidMax > 0,
      JSON.stringify({ finderMidMax: uCat.json && uCat.json.pricing && uCat.json.pricing.finderMidMax }));

    // ---------- V. ANNOUNCEMENTS (Phase-3 features: 4 admin zones) ----------
    log('--- V. Announcements (bar / poster / badges / offer box) ---');
    // V1 defaults: bar = short 1-line approved line, other zones absent.
    let vPub = await req(BASE, 'GET', '/api/v2/announcements');
    check('V1 public announcements default: short bar line, poster/offer null, badges empty',
      vPub.status === 200 && vPub.json.bar && vPub.json.bar.en === 'Sets of 3+ ship free · Free replacement if broken'
        && vPub.json.poster === null && vPub.json.offer_box === null && Object.keys(vPub.json.badges || {}).length === 0,
      JSON.stringify(vPub.json));
    // V2 auth: admin read/write without a session are refused.
    const vNoAuthGet = await req(BASE, 'GET', '/api/v2/admin/announcements');
    const vNoAuthPost = await req(BASE, 'POST', '/api/v2/admin/announcements', { bar: { en: 'x' } });
    check('V2 admin announcements without session -> 401 (GET and POST)',
      vNoAuthGet.status === 401 && vNoAuthPost.status === 401,
      JSON.stringify({ get: vNoAuthGet.status, post: vNoAuthPost.status }));
    // V3 role gate: auditor_readonly may read but never write.
    const vViewerGet = await req(BASE, 'GET', '/api/v2/admin/announcements', null, AUTH(viewerTok));
    const vViewerPost = await req(BASE, 'POST', '/api/v2/admin/announcements', { bar: { en: 'viewer edit' } }, AUTH(viewerTok));
    check('V3 auditor_readonly: GET 200, POST 403 (role gate)',
      vViewerGet.status === 200 && vViewerPost.status === 403,
      JSON.stringify({ get: vViewerGet.status, post: vViewerPost.status }));
    // V4 save + read-back across every public surface.
    const vSave = await req(BASE, 'POST', '/api/v2/admin/announcements', {
      bar: { en: 'Test bar line ' + RUN, hi: '', enabled: true },
      poster: { title_en: 'Poster ' + RUN, text_en: 'Poster text', image: '/img/g/g-3090a-1.webp', link: '/shop.html', enabled: true },
      badges: [{ pid: 'p001', text_en: 'New', text_hi: '', expires_at: new Date(Date.now() + 86400000).toISOString() }],
      offer_box: { text_en: 'Offer box ' + RUN, text_hi: '', enabled: true },
    }, AUTH(ownerTok));
    vPub = await req(BASE, 'GET', '/api/v2/announcements');
    const vSettings = await req(BASE, 'GET', '/api/v2/site-settings');
    const vCat = await req(BASE, 'GET', '/api/v2/catalog');
    const vP1 = vCat.json && vCat.json.products.find(p => p.pid === 'p001');
    check('V4 saved zones show on public endpoint + site-settings bar + catalog badge',
      vSave.status === 200 && vPub.json.bar && vPub.json.bar.en === 'Test bar line ' + RUN
        && vPub.json.poster && vPub.json.poster.title_en === 'Poster ' + RUN
        && vPub.json.offer_box && vPub.json.offer_box.en === 'Offer box ' + RUN
        && vSettings.json.announcement_en === 'Test bar line ' + RUN
        && vP1 && vP1.badge && vP1.badge.en === 'New',
      JSON.stringify({ save: vSave.status, pub: vPub.json, badge: vP1 && vP1.badge }));
    // V5 catalog pricing carries the live points rules (no hard-coded earn).
    check('V5 catalog pricing.points = live config (10/pot, max 50, min 699, referral 30/899/30)',
      vCat.json.pricing.points && vCat.json.pricing.points.earnPerPot === 10 && vCat.json.pricing.points.earnMaxPerOrder === 50
        && vCat.json.pricing.points.redeemMinGoods === 699 && vCat.json.pricing.points.referralDiscountRs === 30
        && vCat.json.pricing.points.referralMinGoods === 899 && vCat.json.pricing.points.referralRewardPoints === 30,
      JSON.stringify(vCat.json.pricing.points));
    // V6 date windows: expired bar + future poster + expired badge all hide.
    const vPast = new Date(Date.now() - 86400000).toISOString();
    const vFuture = new Date(Date.now() + 86400000).toISOString();
    await req(BASE, 'POST', '/api/v2/admin/announcements', {
      bar: { en: 'Expired bar', hi: '', enabled: true, ends_at: vPast },
      poster: { title_en: 'Future poster', text_en: 'x', enabled: true, starts_at: vFuture },
      badges: [{ pid: 'p001', text_en: 'Old', text_hi: '', expires_at: vPast }],
      offer_box: { text_en: 'Off box', text_hi: '', enabled: false },
    }, AUTH(ownerTok));
    vPub = await req(BASE, 'GET', '/api/v2/announcements');
    const vCat2 = await req(BASE, 'GET', '/api/v2/catalog');
    const vP1b = vCat2.json && vCat2.json.products.find(p => p.pid === 'p001');
    check('V6 date-range auto-hide: expired bar/poster-future/badge-expired/offer-off all absent',
      vPub.json.bar === null && vPub.json.poster === null && vPub.json.offer_box === null
        && Object.keys(vPub.json.badges || {}).length === 0 && vP1b && !vP1b.badge,
      JSON.stringify({ pub: vPub.json, badge: vP1b && vP1b.badge }));
    // V7 validation: bad window, overlong text, dangerous image scheme, unknown pid.
    const vBadWin = await req(BASE, 'POST', '/api/v2/admin/announcements', { bar: { en: 'x', starts_at: vFuture, ends_at: vPast } }, AUTH(ownerTok));
    const vBadLong = await req(BASE, 'POST', '/api/v2/admin/announcements', { bar: { en: 'x'.repeat(161) } }, AUTH(ownerTok));
    const vBadImg = await req(BASE, 'POST', '/api/v2/admin/announcements', { poster: { title_en: 'x', image: 'javascript:alert(1)', enabled: true } }, AUTH(ownerTok));
    const vBadPid = await req(BASE, 'POST', '/api/v2/admin/announcements', { badges: [{ pid: 'p999', text_en: 'New' }] }, AUTH(ownerTok));
    check('V7 validation rejects: ends<=starts, 161-char bar, javascript: image, unknown badge pid (all 400)',
      vBadWin.status === 400 && vBadLong.status === 400 && vBadImg.status === 400 && vBadPid.status === 400,
      JSON.stringify({ win: vBadWin.status, long: vBadLong.status, img: vBadImg.status, pid: vBadPid.status }));
    // V8 audit trail + restore defaults for anything after this section.
    const vAudit = await query("SELECT COUNT(*)::int n FROM audit_log WHERE action = 'announcements.update'");
    check('V8 announcements saves written to audit_log', vAudit.rows[0].n >= 2, 'n=' + vAudit.rows[0].n);
    await query("DELETE FROM ops_state WHERE key = 'announcements'");
    vPub = await req(BASE, 'GET', '/api/v2/announcements');
    check('V9 after clearing the row, defaults return (short bar line)',
      vPub.json.bar && vPub.json.bar.en === 'Sets of 3+ ship free · Free replacement if broken', JSON.stringify(vPub.json.bar));

    // ---------- W. Phase-3 FIX round (D2 Hinglish search synonyms, D3 points config) ----------
    log('--- W. Phase-3 FIX (Hinglish search synonyms server-side, points expireDays in catalog) ---');
    const catQ = async (q) => {
      const r = await req(BASE, 'GET', '/api/v2/catalog?q=' + encodeURIComponent(q));
      return (r.json && r.json.products || []).map(p => p.pid);
    };
    const subset = (a, b) => a.every(x => b.includes(x));
    const wBlack = await catQ('black');
    const wKaala = await catQ('kaala');
    check('W1 catalog ?q=kaala -> black pots milein (Hinglish synonym, server-side)',
      wBlack.length > 0 && wKaala.length > 0 && subset(wKaala, wBlack),
      JSON.stringify({ black: wBlack.length, kaala: wKaala.length }));
    const wKaalaGamla = await catQ('kaala gamla');
    check('W2 catalog ?q=kaala gamla -> black pots (word-AND + gamla=pot via kind)',
      wKaalaGamla.length > 0 && subset(wKaalaGamla, wBlack),
      JSON.stringify({ n: wKaalaGamla.length }));
    const wBalcony = await catQ('balcony');
    const wBalkoni = await catQ('balkoni');
    check('W3 catalog ?q=balkoni -> balcony-space pots (synonym + spaces match)',
      wBalcony.length > 0 && wBalkoni.length > 0 && subset(wBalkoni, wBalcony),
      JSON.stringify({ balcony: wBalcony.length, balkoni: wBalkoni.length }));
    const wWhite = await catQ('white');
    const wSafed = await catQ('safed');
    const wBlue = await catQ('blue');
    const wNeela = await catQ('neela');
    check('W4 catalog ?q=safed/neela -> white/blue pots (colour synonyms)',
      wSafed.length > 0 && subset(wSafed, wWhite) && wNeela.length > 0 && subset(wNeela, wBlue),
      JSON.stringify({ white: wWhite.length, safed: wSafed.length, blue: wBlue.length, neela: wNeela.length }));
    const wCat = await req(BASE, 'GET', '/api/v2/catalog');
    const wPts = wCat.json && wCat.json.pricing && wCat.json.pricing.points;
    check('W5 catalog pricing.points me expireDays live config se (D3: copy hard-code nahi)',
      !!wPts && wPts.expireDays === 45 && wPts.earnPerPot > 0 && wPts.redeemMinGoods > 0,
      JSON.stringify(wPts));

    log(`\n==== RESULT: ${pass} passed, ${fail} failed ====`);



    await getPool().end();
  } catch (e) {
    log('SUITE ERROR: ' + (e && e.stack || e));
    fail++;
  } finally {
    srv.kill(); srv2.kill();
    fs.writeFileSync(path.join(__dirname, 'test-output.txt'), lines.join('\n') + '\n');
    process.exit(fail ? 1 : 0);
  }
})();
