// Unit tests for the pricing engines — node:test (built-in, zero install).
// Why not Vitest: verified 2026-12-02 on its real GitHub page
// (vitest-dev/vitest, ~17,413 stars, MIT, active) — but it requires the
// Vite toolchain (Vite >= 6.4) and this repo has no build pipeline at all
// (plain CommonJS + static files). node:test covers these pure functions
// with no new dependency. Run: npm run test:unit
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const { priceCart, planEligible, planEligiblePrices, strictQty } = require('../../lib/pricing');
const legacy = require('../../api/_pricing');
const CATALOG = require('../../api/_catalog');

const priceConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../../db/seed/price_config.json'), 'utf8'));
const config = { ...priceConfig, shipping_rule: 'LOCKED_CARD' };

const P300 = 'p001'; // Rs 450 set-eligible base pot (provisional card)
const P3040 = 'p002'; // the 3040 (Rs 500, never set-builds)
const P600 = Object.keys(CATALOG).find(p => CATALOG[p].price === 600 && !CATALOG[p].eligibleBase);

test('fixture sanity: pids exist with expected prices', () => {
  assert.equal(CATALOG[P300].price, 450);
  assert.equal(CATALOG[P300].eligibleBase, true);
  assert.equal(CATALOG[P3040].sku, 'AAN-3040');
  assert.ok(P600, 'a Rs 600 premium pid exists');
});

test('eligible matrix 1-12 (pickup goods + seed packets)', () => {
  const matrix = { 1: [450, 0], 2: [900, 0], 3: [1199, 0], 4: [1599, 0], 5: [1999, 1], 6: [2398, 0], 7: [2798, 0], 8: [3198, 1], 9: [3597, 0], 10: [3997, 0], 11: [4397, 1], 12: [4796, 0] };
  for (const [n, [goods, seeds]] of Object.entries(matrix)) {
    const r = priceCart([{ pid: P300, qty: Number(n) }], 'pickup', '', CATALOG, config);
    assert.equal(r.goods, goods, `x${n} goods`);
    assert.equal(r.seedPackets, seeds, `x${n} seeds`);
    assert.equal(r.total, goods, `x${n} total (pickup free)`);
    assert.equal(r.goodsPaise, goods * 100);
  }
});

test('shipping: single local / india, set ships free', () => {
  let r = priceCart([{ pid: P300, qty: 1 }], 'local', '302001', CATALOG, config);
  assert.equal(r.shipping, 59); assert.equal(r.total, 509);
  r = priceCart([{ pid: P300, qty: 1 }], 'india', '110001', CATALOG, config);
  assert.equal(r.shipping, 149); assert.equal(r.total, 599);
  r = priceCart([{ pid: P300, qty: 3 }], 'india', '110001', CATALOG, config);
  assert.equal(r.shipping, 0); assert.equal(r.total, 1199);
  r = priceCart([{ pid: P300, qty: 5 }], 'local', '302001', CATALOG, config);
  assert.equal(r.shipping, 0); assert.equal(r.seedPackets, 1);
});

test('premium pots never set-build and always pay per-pot shipping', () => {
  let r = priceCart([{ pid: P600, qty: 3 }], 'pickup', '', CATALOG, config);
  assert.equal(r.goods, 1800);
  r = priceCart([{ pid: P600, qty: 1 }, { pid: P3040, qty: 1 }], 'india', '110001', CATALOG, config);
  assert.equal(r.goods, 1100); assert.equal(r.shipping, 298); assert.equal(r.total, 1398);
  r = priceCart([{ pid: P3040, qty: 3 }], 'pickup', '', CATALOG, config);
  assert.equal(r.goods, 1500);
});

test('3040 rides free as add-on with a set, pays alone', () => {
  let r = priceCart([{ pid: P3040, qty: 1 }], 'india', '110001', CATALOG, config);
  assert.equal(r.total, 649);
  r = priceCart([{ pid: P300, qty: 3 }, { pid: P3040, qty: 1 }], 'india', '110001', CATALOG, config);
  assert.equal(r.shipping, 0); assert.equal(r.goods, 1699);
});

test('eligible add-on rides free with a set (6 pots = 2xSet3, shipping 0)', () => {
  const r = priceCart([{ pid: P300, qty: 6 }], 'india', '110001', CATALOG, config);
  assert.equal(r.goods, 2398); assert.equal(r.shipping, 0);
});

test('per-pot price edits reach the bill (R8): eligible singles charge own price', () => {
  const cat = { ...CATALOG, [P300]: { ...CATALOG[P300], price: 475 } };
  const r = priceCart([{ pid: P300, qty: 1 }], 'pickup', '', cat, config);
  assert.equal(r.goods, 475);
  const r2 = priceCart([{ pid: P300, qty: 2 }], 'pickup', '', cat, config);
  assert.equal(r2.goods, 950);
});

test('validation errors carry code VALIDATION', () => {
  const bad = (fn) => assert.throws(fn, (e) => e.code === 'VALIDATION');
  bad(() => priceCart([], 'pickup', '', CATALOG, config));
  bad(() => priceCart([{ pid: P300, qty: 1 }], 'courier', '', CATALOG, config));
  bad(() => priceCart([{ pid: P300, qty: 1 }], 'local', '110001', CATALOG, config));
  bad(() => priceCart([{ pid: P300, qty: 1 }], 'india', '30201', CATALOG, config));
  bad(() => priceCart([{ pid: 'nope', qty: 1 }], 'pickup', '', CATALOG, config));
  bad(() => priceCart([{ pid: P300, qty: 0 }], 'pickup', '', CATALOG, config));
  bad(() => priceCart([{ pid: P300, qty: 2.7 }], 'pickup', '', CATALOG, config));
  bad(() => priceCart([{ pid: P300, qty: '3abc' }], 'pickup', '', CATALOG, config));
  bad(() => priceCart([{ pid: P300, qty: 100 }], 'pickup', '', CATALOG, config));
});

test('strictQty accepts clean integers only', () => {
  assert.equal(strictQty(1), 1);
  assert.equal(strictQty(99), 99);
  assert.equal(strictQty('3'), 3);
  assert.equal(strictQty(' 4 '), 4);
  assert.equal(strictQty(0), null);
  assert.equal(strictQty(100), null);
  assert.equal(strictQty(2.7), null);
  assert.equal(strictQty('3abc'), null);
  assert.equal(strictQty(''), null);
  assert.equal(strictQty(null), null);
  assert.equal(strictQty(undefined), null);
  assert.equal(strictQty(-1), null);
});

test('planEligiblePrices: cheapest combo, seed tie-break, cheapest units are add-ons', () => {
  const SP = { 3: 1199, 4: 1599, 5: 1999 };
  assert.deepEqual(planEligible(6, SP, 450), { cost: 2398, seeds: 0, lines: 2, n5: 0, n4: 0, n3: 2, addons: 0 });
  const p5 = planEligible(5, SP, 450);
  assert.equal(p5.cost, 1999); assert.equal(p5.n5, 1); assert.equal(p5.seeds, 1);
  const p8 = planEligible(8, SP, 450);
  assert.equal(p8.cost, 3198); assert.equal(p8.seeds, 1);
  // mixed prices: 3 units [400, 450, 500] -> Set3 (1199) beats singles (1350)
  const mixed = planEligiblePrices([500, 400, 450], SP);
  assert.equal(mixed.cost, 1199); assert.equal(mixed.n3, 1); assert.equal(mixed.addons, 0);
  // 4 units [400,450,500,550] -> Set4 1599 vs Set3+cheapest addon 1199+400=1599 tie -> fewer lines wins (Set4 = 1 line)
  const tie = planEligiblePrices([550, 400, 500, 450], SP);
  assert.equal(tie.cost, 1599);
  assert.equal(planEligiblePrices([], SP).cost, 0);
});

test('legacy v1 engine agrees on the full matrix', () => {
  const matrix = { 1: 450, 2: 900, 3: 1199, 4: 1599, 5: 1999, 6: 2398, 7: 2798, 8: 3198, 9: 3597, 10: 3997, 11: 4397, 12: 4796 };
  for (const [n, goods] of Object.entries(matrix)) {
    assert.equal(legacy.priceCart([{ pid: P300, qty: Number(n) }], 'pickup', '').goods, goods, `legacy x${n}`);
  }
  assert.equal(legacy.priceCart([{ pid: P300, qty: 1 }], 'india', '110001').total, 599);
  assert.throws(() => legacy.priceCart([], 'pickup', ''));
});
