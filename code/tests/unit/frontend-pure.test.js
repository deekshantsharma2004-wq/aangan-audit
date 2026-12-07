// Unit tests for the pure (DOM-free) functions in assets/app.js.
// app.js is a browser script; it is loaded in a vm sandbox with minimal
// browser stubs (localStorage, document, window). Only functions that do
// not need a real DOM are tested here — rendering, Swiper/PhotoSwipe and
// fetch flows are covered by the Playwright browser test, not unit tests.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadApp() {
  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval, clearInterval,
    localStorage, sessionStorage: localStorage,
    navigator: { language: 'en-IN' },
    location: { search: '', pathname: '/', reload() {} },
    window: { matchMedia: () => ({ matches: false }), addEventListener() {} },
    document: {
      querySelector: () => null,
      querySelectorAll: () => [],
      getElementById: () => null,
      addEventListener() {},
      documentElement: { setAttribute() {} },
      body: { insertAdjacentHTML() {} },
    },
    fetch: () => Promise.reject(new Error('no network in unit tests')),
    URLSearchParams, Intl, JSON, Math, Number, String, Array, Object, Map, Set, Promise, Date,
  };
  sandbox.window.localStorage = localStorage;
  vm.createContext(sandbox);
  // app.js is split into two files (deploy per-file size limit, 2026-12-02);
  // the browser loads both in order — the sandbox does the same.
  const src = fs.readFileSync(path.join(__dirname, '../../assets/app.js'), 'utf8')
    + '\n' + fs.readFileSync(path.join(__dirname, '../../assets/app-part2.js'), 'utf8');
  vm.runInContext(src, sandbox, { filename: 'app.js' });
  // const/let declarations do not attach to the vm global; surface the
  // pure helpers explicitly for the tests.
  vm.runInContext('globalThis.__api = { esc, rs, fmtSizeStr, normPrice, money, moneyDisp, bagJson, mergeBags, cart, normImages, cardHTML, I18N, pointsCfg };', sandbox);
  return { sandbox: sandbox.__api, store };
}

test('esc escapes HTML metacharacters', () => {
  const { sandbox } = loadApp();
  assert.equal(sandbox.esc('<b>"x" & \'y\'</b>'), '&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;');
  assert.equal(sandbox.esc(null), '');
  assert.equal(sandbox.esc(42), '42');
});

test('rs formats rupees in Indian grouping', () => {
  const { sandbox } = loadApp();
  assert.equal(sandbox.rs(450), '₹450');
  assert.equal(sandbox.rs(1199), '₹1,199');
  assert.equal(sandbox.rs(100000), '₹1,00,000');
});

test('fmtSizeStr cleans the printed catalogue form', () => {
  const { sandbox } = loadApp();
  assert.equal(sandbox.fmtSizeStr('SIZE-21*14 CM'), '21 × 14 cm');
  assert.equal(sandbox.fmtSizeStr('SIZE-10*11 CM'), '10 × 11 cm');
  assert.equal(sandbox.fmtSizeStr(''), '');
});

test('normPrice / money accept paise objects and plain numbers', () => {
  const { sandbox } = loadApp();
  assert.equal(sandbox.normPrice({ paise: 45000 }), 450);
  assert.equal(sandbox.normPrice(450), 450);
  assert.equal(sandbox.normPrice(null), null);
  assert.equal(sandbox.money({ paise: 119900 }), 1199);
  assert.equal(sandbox.money(null), 0);
  // Rebuild 2026-12-02: moneyDisp normalizes the backend "Rs " display to ₹
  // so every customer surface uses one currency symbol.
  assert.equal(sandbox.moneyDisp({ paise: 45000, display: 'Rs 450' }), '₹450');
  assert.equal(sandbox.moneyDisp(450), '₹450');
});

// Phase 1 M9 (2026-12-05): UI qty clamp is 50 now (was 99) — tampered
// storage (qty 500) must never reach the price call. Server cap stays 99.
test('bagJson filters empties, clamps to 50, sorts by pid', () => {
  const { sandbox } = loadApp();
  assert.equal(
    sandbox.bagJson([{ pid: 'p002', qty: 150 }, { pid: 'p001', qty: 2 }, { pid: 'p003', qty: 0 }]),
    JSON.stringify([{ pid: 'p001', qty: 2 }, { pid: 'p002', qty: 50 }]));
});

test('cart add/count/items/clear on localStorage', () => {
  const { sandbox } = loadApp();
  sandbox.cart.add('p001', 2);
  sandbox.cart.add('p001', 1);
  sandbox.cart.add('p002', 5);
  assert.equal(sandbox.cart.count(), 8);
  assert.equal(JSON.stringify(sandbox.cart.items().sort((a, b) => a.pid < b.pid ? -1 : 1)),
    JSON.stringify([{ pid: 'p001', qty: 3 }, { pid: 'p002', qty: 5 }]));
  sandbox.cart.add('p002', 500); // clamps at 50 (Phase 1 M9)
  assert.equal(sandbox.cart.get().p002, 50);
  sandbox.cart.clear();
  assert.equal(sandbox.cart.count(), 0);
});

test('mergeBags: clean takes max, dirty takes local, removed wins', () => {
  const { sandbox, store } = loadApp();
  // clean (not dirty): larger qty per pid survives
  store.set('aangan_cart', JSON.stringify({ p001: 2 }));
  store.delete('aangan_cart_dirty'); store.delete('aangan_cart_removed');
  assert.equal(JSON.stringify(sandbox.mergeBags([{ pid: 'p001', qty: 5 }, { pid: 'p002', qty: 1 }])), JSON.stringify({ p001: 5, p002: 1 }));
  // dirty: this device qty is truth
  store.set('aangan_cart_dirty', '1');
  assert.equal(JSON.stringify(sandbox.mergeBags([{ pid: 'p001', qty: 5 }])), JSON.stringify({ p001: 2 }));
  // removed on this device: gone even if server still has it
  store.set('aangan_cart_removed', JSON.stringify(['p002']));
  assert.equal(JSON.stringify(sandbox.mergeBags([{ pid: 'p002', qty: 3 }])), JSON.stringify({ p001: 2 }));
});

test('normImages passes width/height through (perf fix)', () => {
  const { sandbox } = loadApp();
  const out = sandbox.normImages({ images: [{ slot: 'hero', label: 'Front view', file: '/img/g/x.webp', width: 950, height: 716 }, { file: '' }] });
  assert.equal(JSON.stringify(out), JSON.stringify([{ slot: 'hero', label: 'Front view', file: '/img/g/x.webp', width: 950, height: 716 }]));
});

test('normImages drops scale + size diagram slides (listing audit 2026-12-05)', () => {
  const { sandbox } = loadApp();
  const out = sandbox.normImages({ images: [
    { slot: 'hero', label: 'Front view', file: '/img/g/x-1.webp' },
    { slot: 'gallery-2', label: 'Size diagram', file: '/img/g/size-x.png' },
    { slot: 'gallery-3', label: 'Scale view', file: '/img/g/scale-x.png' },
    { slot: 'gallery-4', label: 'In a home', file: '/img/g/x-2.webp' },
  ] });
  assert.equal(JSON.stringify(out.map(x => x.file)), JSON.stringify(['/img/g/x-1.webp', '/img/g/x-2.webp']));
});

test('cardHTML emits width/height + decoding on the product image', () => {
  const { sandbox } = loadApp();
  const html = sandbox.cardHTML({
    pid: 'p001', slug: 'x', name: 'X', kind: 'pot', price: 450, mrp: 450, perSet: false,
    sizePrinted: 'SIZE-10*11 CM', availability: 'in_stock', setEligible: true,
    images: [{ file: '/img/g/x.webp', width: 950, height: 716 }],
  });
  assert.match(html, /width="950" height="716"/);
  assert.match(html, /decoding="async"/);
  assert.match(html, /loading="lazy"/);
});

// Phase-3 FIX D3 (independent check): the three explanatory points strings
// must be built from the live config object — with a fake config the copy
// must show the fake numbers, never the old hard-coded 10/50/₹699/45.
test('points copy strings build numbers from config (D3)', () => {
  const { sandbox } = loadApp();
  const pc = { earnPerPot: 7, earnMaxPerOrder: 40, redeemMinGoods: 999, redeemMaxPerOrder: 25, expireDays: 30 };
  for (const lang of ['en', 'hi']) {
    const L = sandbox.I18N[lang];
    assert.equal(typeof L.pointsNote, 'function', lang + ' pointsNote is a function');
    assert.equal(typeof L.noPoints, 'function', lang + ' noPoints is a function');
    assert.equal(typeof L.chatPointsAns, 'function', lang + ' chatPointsAns is a function');
    const note = L.pointsNote(pc);
    assert.match(note, /7/); assert.match(note, /40/); assert.match(note, /999/); assert.match(note, /25/);
    assert.doesNotMatch(note, /699/);
    assert.match(L.noPoints(pc), /7/);
    const ans = L.chatPointsAns(pc);
    assert.match(ans, /30/); assert.match(ans, /999/);
    assert.doesNotMatch(ans, /45/);
  }
});

test('pointsCfg is null until the catalog config loads (D3 honesty)', () => {
  const { sandbox } = loadApp();
  assert.equal(sandbox.pointsCfg(), null);
});

// Micro-fix (Layer 3 extra finding): pointsRule + checkinRule must also be
// built from the live config object — with a fake config the copy must show
// the fake numbers, never the old hard-coded ₹699/45 or 2/+5/50/30. The dead
// usePoints string (no t('usePoints') call anywhere) must stay removed.
test('pointsRule + checkinRule build numbers from config (micro-fix)', () => {
  const { sandbox } = loadApp();
  const pc = { earnPerPot: 7, earnMaxPerOrder: 40, redeemMinGoods: 999, redeemMaxPerOrder: 20, expireDays: 30, checkinPerDay: 3, streakBonus: 9, checkinMonthlyCap: 60, checkinExpireDays: 10 };
  for (const lang of ['en', 'hi']) {
    const L = sandbox.I18N[lang];
    assert.equal(typeof L.pointsRule, 'function', lang + ' pointsRule is a function');
    assert.equal(typeof L.checkinRule, 'function', lang + ' checkinRule is a function');
    const rule = L.pointsRule(pc);
    assert.match(rule, /999/); assert.match(rule, /30/);
    assert.doesNotMatch(rule, /699/); assert.doesNotMatch(rule, /45/);
    const ck = L.checkinRule(pc);
    assert.match(ck, /3/); assert.match(ck, /9/); assert.match(ck, /60/); assert.match(ck, /10/);
    assert.doesNotMatch(ck, /50/);
    // Coordinator micro-fix (Layer 3 leftover): checkinBtn must also follow
    // config — fake config shows +3, null config shows no number (no guess).
    assert.equal(typeof L.checkinBtn, 'function', lang + ' checkinBtn is a function');
    assert.match(L.checkinBtn(pc), /\+3/);
    assert.doesNotMatch(L.checkinBtn(pc), /\+2/);
    assert.doesNotMatch(L.checkinBtn(null), /\+/);
    // Coordinator micro-fix 2: pointsExpiring threshold must follow config.
    assert.match(L.pointsExpiring(5, '1 Jan', pc), /999/);
    assert.doesNotMatch(L.pointsExpiring(5, '1 Jan', pc), /699/);
    assert.doesNotMatch(L.pointsExpiring(5, '1 Jan', null), /₹/);
    assert.equal(L.usePoints, undefined, lang + ' dead usePoints string removed');
  }
});
