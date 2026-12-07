// AANGAN v2 pricing engine — server-side only; client totals are never trusted.
//
// SET-FORMING = cheapest-combination rule (independent QA finding B06, 2026-11-13):
// form the cheapest combination of Set5 (+1 seed packet) / Set4 / Set3 from the
// set-eligible pots, with every remaining eligible pot as an add-on riding with
// the set. Tie-break: more seed packets, then fewer lines.
// Prices come from business_config (provisional card 2026-11-30: single Rs 450,
// Set3 Rs 1,199, Set4 Rs 1,599, Set5 Rs 1,999) — nothing is hard-coded here.
// Verified matrix on the provisional card (pickup goods): 1->450, 2->900, 3->1,199,
// 4->1,599, 5->1,999+seed, 6->2,398 (2xSet3), 7->2,798 (Set4+Set3),
// 8->3,198+seed (Set5+Set3), 9->3,597 (3xSet3), 10->3,997 (Set4+2xSet3),
// 11->4,397+seed (Set5+2xSet3), 12->4,796 (4xSet3).
//
// R8 fix (blocker 2): eligible pots are charged at their OWN catalogue price
// when they are singles/add-ons — a per-pot price edit in Admin now reaches
// the bill (before, every eligible pot silently charged the config base
// price, so card and bill disagreed). Set prices stay bundle prices from
// config. Cheapest combination with per-unit prices: for any set combo the
// cheapest units are the add-ons and the priciest units sit inside sets
// (that is what makes the total cheapest). With all prices equal to the base
// price the verified matrix above is reproduced exactly.
//
// SHIPPING (config flag SHIPPING_RULE, from business_config):
//   'LOCKED_CARD'   -> per-pot: local +Rs 59/pot, pan-India +Rs 149/pot, pickup free.
//                      Sets ship free; add-on pots (regular + 3040) riding with a set
//                      ship free; premium non-3040 singles always pay per-pot;
//                      a per-set product counts as 1 shipping unit; singles never free.
//                      There is NO Rs 999 threshold (rejected experiment, not live).
//   'FLAT_PER_ORDER'-> inactive alternative (Rs 59/149 per order, free >= Rs 999).
//                      Flip ONLY on a recorded founder decision.
// Fulfilment keys: 'pickup' | 'local' | 'india'. Customer copy never names a city.

// R8 fix (developer-nazar minor): every customer-input error from this engine
// carries code VALIDATION so the order endpoint answers 400 with the real
// message instead of a generic 500 (the price endpoint already mapped these).
const bad = (m) => Object.assign(new Error(m), { code: 'VALIDATION' });

// R11 fix (developer cosmetic): a quantity must be a whole number 1..99.
// parseInt silently truncated 2.7 -> 2 and "3abc" -> 3, so garbage input
// became a real (wrong) quantity. Now anything that is not a clean integer
// (or a digits-only string) is rejected with a clean 400 instead.
function strictQty(v) {
  const n = (typeof v === 'string' && /^\d+$/.test(v.trim())) ? Number(v) : v;
  return (Number.isInteger(n) && n >= 1 && n <= 99) ? n : null;
}

function planEligiblePrices(unitPrices, setPrices) {
  // unitPrices: per-unit prices of eligible pots (any order).
  // Cheapest units become add-ons (charged at their own price); the rest sit
  // inside sets at bundle prices. Search every (n5,n4,n3) combo — units are
  // capped at 200, so this stays tiny.
  const sorted = [...unitPrices].sort((a, b) => a - b);
  const prefix = [0];
  for (const p of sorted) prefix.push(prefix[prefix.length - 1] + p);
  const units = sorted.length;
  const better = (a, b) => {
    if (!b) return true;
    if (a.cost !== b.cost) return a.cost < b.cost;
    if (a.seeds !== b.seeds) return a.seeds > b.seeds;   // tie-break: more seeds
    return a.lines < b.lines;                            // then fewer lines
  };
  let best = null;
  for (let n5 = 0; n5 * 5 <= units; n5++)
    for (let n4 = 0; n5 * 5 + n4 * 4 <= units; n4++)
      for (let n3 = 0; n5 * 5 + n4 * 4 + n3 * 3 <= units; n3++) {
        const addons = units - (n5 * 5 + n4 * 4 + n3 * 3);
        const cand = {
          cost: n5 * setPrices[5] + n4 * setPrices[4] + n3 * setPrices[3] + prefix[addons],
          seeds: n5, lines: n5 + n4 + n3 + addons, n5, n4, n3, addons,
        };
        if (better(cand, best)) best = cand;
      }
  return best || { cost: 0, seeds: 0, lines: 0, n5: 0, n4: 0, n3: 0, addons: 0 };
}

// Back-compat wrapper: uniform base price (the old DP's exact behaviour).
function planEligible(units, setPrices, basePrice) {
  return planEligiblePrices(new Array(units).fill(basePrice), setPrices);
}

// catalog: Map/object pid -> {sku, price (Rs), perSet, eligibleBase}
// items: [{pid, qty}] — returns rupees figures (live-API shape) + paise mirrors.
function priceCart(items, fulfilment, pincode, catalog, config) {
  if (!Array.isArray(items) || items.length === 0) throw bad('Your bag is empty.');
  // Complete-edit fix (B-18): hard caps on lines and units.
  if (items.length > 50) throw bad('Please check your bag and try again.');
  if (!['pickup', 'local', 'india'].includes(fulfilment)) throw bad('Please choose how you would like to receive your order.');
  // Complete-edit fix: the local-pincode rule is not spelled out to customers
  // (the old message named the exact prefix); say what to do instead.
  if (fulfilment === 'local' && !/^302\d{3}$/.test(pincode || '')) throw bad('Local delivery is not available for this pincode. Please choose shipping across India, or pickup.');
  if (fulfilment === 'india' && !/^[1-9]\d{5}$/.test(pincode || '')) throw bad('Please enter a valid 6-digit pincode.');

  const SHIPPING_RULE = (config && config.shipping_rule) || 'LOCKED_CARD';
  const setPrices = { 3: config.bundles.set_of_3.price, 4: config.bundles.set_of_4.price, 5: config.bundles.set_of_5.price };
  const basePrice = config.single_pot.regular.selling_price;

  const lines = [];
  let eligibleUnits = 0, premiumGoods = 0, shipUnitsPremium = 0, units3040 = 0;
  const eligibleList = []; // per-unit {pid, price}, input order
  for (const it of items) {
    const rec = catalog[it.pid];
    if (!rec) throw bad('One item in your bag is no longer available.');
    const qty = strictQty(it.qty);
    if (!qty) throw bad('Please check the quantities in your bag.');
    if (rec.eligibleBase) {
      eligibleUnits += qty;
      // R8 fix: the pot's own price (admin edits included), never the
      // config base price. Falls back to base only if a record lacks price.
      const unitPrice = (rec.price != null && rec.price > 0) ? rec.price : basePrice;
      for (let i = 0; i < qty; i++) eligibleList.push({ pid: it.pid, price: unitPrice });
    } else {
      premiumGoods += rec.price * qty;
      lines.push({ pid: it.pid, qty, unitPrice: rec.price, amount: rec.price * qty, kind: rec.perSet ? 'per_set' : 'single' });
      if (rec.sku === 'AAN-3040') units3040 += qty; else shipUnitsPremium += qty;
    }
  }

  const plan = planEligiblePrices(eligibleList.map(u => u.price), setPrices);
  const eligibleListTotal = eligibleList.reduce((a, u) => a + u.price, 0);
  // Set membership: priciest units sit inside sets, cheapest are add-ons.
  // expandedEligible is ordered priciest-first so orders.js can take() set
  // members from the front exactly as before. Stable for equal prices.
  const expandedEligible = eligibleList
    .map((u, i) => ({ ...u, i }))
    .sort((a, b) => (b.price - a.price) || (a.i - b.i))
    .map(u => u.pid);
  const addonUnits = eligibleList
    .map((u, i) => ({ ...u, i }))
    .sort((a, b) => (a.price - b.price) || (a.i - b.i))
    .slice(0, plan.addons);

  let goods = premiumGoods + plan.cost;
  if (plan.n5) lines.push({ kind: 'set', label: 'Set of 5 pots', labelHi: '5 गमलों का सेट', qty: plan.n5, unitPrice: setPrices[5], amount: plan.n5 * setPrices[5], seedPacket: true });
  if (plan.n4) lines.push({ kind: 'set', label: 'Set of 4 pots', labelHi: '4 गमलों का सेट', qty: plan.n4, unitPrice: setPrices[4], amount: plan.n4 * setPrices[4] });
  if (plan.n3) lines.push({ kind: 'set', label: 'Set of 3 pots', labelHi: '3 गमलों का सेट', qty: plan.n3, unitPrice: setPrices[3], amount: plan.n3 * setPrices[3] });
  if (plan.addons) {
    const setFormed = plan.n3 + plan.n4 + plan.n5 > 0;
    // One line per design at that design's own price (no generic label —
    // the client shows the product name, so card and bill always agree).
    const byPid = new Map();
    for (const u of addonUnits) {
      const g = byPid.get(u.pid) || { pid: u.pid, qty: 0, unitPrice: u.price, amount: 0, kind: setFormed ? 'addon' : 'single' };
      g.qty += 1; g.amount += u.price; byPid.set(u.pid, g);
    }
    for (const g of byPid.values()) lines.push(g);
  }
  const inSets = eligibleUnits - plan.addons;
  if (inSets > 0) lines.push({ kind: 'note', label: `The set offer above already covers ${inSets} of these pots.`, labelHi: `${inSets} गमले ऊपर वाले सेट ऑफ़र में शामिल हैं` });

  // Complete-edit fix (B-21): totalUnits uses the same per-line clamp as the
  // pricing loop, so the displayed unit count can never disagree with pricing.
  const totalUnits = items.reduce((a, it) => a + (strictQty(it.qty) || 0), 0);
  if (totalUnits > 200) throw bad('Please check the quantities in your bag.');
  let shipping = 0, shippingLabel = 'Pickup — free', shippingLabelHi = 'पिकअप — मुफ़्त', shipUnits = 0;
  if (fulfilment !== 'pickup') {
    const perPot = fulfilment === 'local' ? config.delivery.local_delivery.shipping : config.delivery.pan_india_shipped.shipping;
    if (SHIPPING_RULE === 'LOCKED_CARD') {
      const setFormed = plan.n3 + plan.n4 + plan.n5 > 0;
      shipUnits = shipUnitsPremium + (units3040 && !setFormed ? units3040 : 0) + (!setFormed ? eligibleUnits : 0);
      shipping = shipUnits * perPot;
      if (shipUnits === 0) { shippingLabel = 'Free shipping (set offer)'; shippingLabelHi = 'मुफ़्त डिलीवरी (सेट ऑफ़र)'; }
      else if (fulfilment === 'local') { shippingLabel = `Local delivery — Rs ${perPot} per pot`; shippingLabelHi = `लोकल डिलीवरी — ₹${perPot} प्रति गमला`; }
      else { shippingLabel = `Shipping across India — Rs ${perPot} per pot`; shippingLabelHi = `पूरे भारत में डिलीवरी — ₹${perPot} प्रति गमला`; }
    } else { // FLAT_PER_ORDER (inactive alternative)
      shipping = (goods >= 999 || plan.n3 + plan.n4 + plan.n5 > 0) ? 0 : perPot;
      shipUnits = shipping === 0 ? 0 : 1;
      if (shipping === 0) { shippingLabel = 'Free shipping'; shippingLabelHi = 'मुफ़्त डिलीवरी'; }
      else if (fulfilment === 'local') { shippingLabel = 'Local delivery'; shippingLabelHi = 'लोकल डिलीवरी'; }
      else { shippingLabel = 'Shipping across India'; shippingLabelHi = 'पूरे भारत में डिलीवरी'; }
    }
  }
  const total = goods + shipping;
  return {
    lines, goods, shipping, shippingLabel, shippingLabelHi, total, totalUnits,
    seedPackets: plan.n5, rule: SHIPPING_RULE,
    plan: { n3: plan.n3, n4: plan.n4, n5: plan.n5, addons: plan.addons, eligibleUnits, expandedEligible },
    shipUnits, premiumGoods, eligibleListTotal,
    goodsPaise: goods * 100, shippingPaise: shipping * 100, totalPaise: total * 100,
  };
}

module.exports = { priceCart, planEligible, planEligiblePrices, strictQty };
