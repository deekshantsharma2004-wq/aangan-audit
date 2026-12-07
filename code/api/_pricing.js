// AANGAN server pricing engine — the ONLY place money is calculated.
// Client totals are never trusted; /api/price and /api/order both recompute here.
//
// SHIPPING_RULE is the single config flag for shipping:
//   'LOCKED_CARD'        -> this chat's locked price card (price_config_v1.json):
//                           per-pot shipping — local +Rs 59/pot, pan-India +Rs 149/pot,
//                           pickup free; Set of 3/4/5 ship free; extra regular pots and the
//                           3040 bought with a set ride free as add-ons; singles never free.
//   'FLAT_PER_ORDER'     -> the alternative flat per-order rule (Rs 59 / Rs 149 per order,
//                           free at goods >= Rs 999). NOT ACTIVE. Flip only on a recorded
//                           founder decision — the locked card lists the Rs 999 threshold
//                           under rejected_experiments_not_live.
const SHIPPING_RULE = 'LOCKED_CARD';

const CATALOG = require('./_catalog');
const SET_PRICES = { 3: 1199, 4: 1599, 5: 1999 };

function formSets(units) {
  // units = count of eligible Rs 450 single pots. Returns {n3,n4,n5,singles}:
  // the CHEAPEST locked-card combination covering all units — Set of 5 (Rs 1,999,
  // +1 seed packet each), Set of 4 (Rs 1,599), Set of 3 (Rs 1,199), and any remaining
  // pots as Rs 450 singles/add-ons (add-ons ride free with a bundle — see shipping).
  // Tie-break: more seed packets (more Sets of 5), then fewer lines.
  // (Bug B06: the old remainder handling broke up a Set of 5 whenever units % 5
  // was 1 or 2, overcharging Rs 99 and dropping a seed packet — e.g. 6 pots were
  // priced 2 x Set of 3 = Rs 2,398 instead of Set of 5 + add-on = Rs 2,449.)
  let best = null;
  for (let n5 = 0; n5 * 5 <= units; n5++) {
    for (let n4 = 0; n5 * 5 + n4 * 4 <= units; n4++) {
      const rest = units - n5 * 5 - n4 * 4;
      // For a fixed (n5, n4), filling the rest with as many Sets of 3 as possible is
      // always cheapest: each Set of 3 (Rs 1,199) replaces three Rs 450 singles (Rs 1,350).
      const n3 = Math.floor(rest / 3), singles = rest - n3 * 3;
      const cost = n5 * SET_PRICES[5] + n4 * SET_PRICES[4] + n3 * SET_PRICES[3] + singles * 450;
      const lines = (n5 > 0) + (n4 > 0) + (n3 > 0) + (singles > 0);
      if (!best || cost < best.cost ||
          (cost === best.cost && (n5 > best.n5 || (n5 === best.n5 && lines < best.lines)))) {
        best = { n3, n4, n5, singles, cost, lines };
      }
    }
  }
  return { n3: best.n3, n4: best.n4, n5: best.n5, singles: best.singles };
}

function priceCart(items, fulfilment, pincode) {
  if (!Array.isArray(items) || items.length === 0) throw new Error('Your bag is empty.');
  if (!['pickup', 'local', 'india'].includes(fulfilment)) throw new Error('Please choose how you would like to receive your order.');
  if (fulfilment === 'local' && !/^302\d{3}$/.test(pincode || '')) throw new Error('Local delivery needs a local pincode (starts with 302).');
  if (fulfilment === 'india' && !/^[1-9]\d{5}$/.test(pincode || '')) throw new Error('Please enter a valid 6-digit pincode.');

  const lines = [];
  let eligibleUnits = 0, premiumGoods = 0, shipUnitsPremium = 0, has3040 = false;
  for (const it of items) {
    const rec = CATALOG[it.pid];
    if (!rec) throw new Error('One item in your bag is no longer available.');
    const qty = Math.max(1, Math.min(99, parseInt(it.qty, 10) || 0));
    if (!qty) throw new Error('Please check the quantities in your bag.');
    if (rec.eligibleBase) {
      eligibleUnits += qty;
    } else {
      premiumGoods += rec.price * qty;
      lines.push({ pid: it.pid, qty, unitPrice: rec.price, amount: rec.price * qty, kind: 'single' });
      if (rec.sku === 'AAN-3040') has3040 = true; else shipUnitsPremium += qty;
    }
  }
  const sets = formSets(eligibleUnits);
  let goods = premiumGoods;
  if (sets.n5) { goods += sets.n5 * SET_PRICES[5]; lines.push({ kind: 'set', label: 'Set of 5 pots', qty: sets.n5, unitPrice: SET_PRICES[5], amount: sets.n5 * SET_PRICES[5], seedPacket: true }); }
  if (sets.n4) { goods += sets.n4 * SET_PRICES[4]; lines.push({ kind: 'set', label: 'Set of 4 pots', qty: sets.n4, unitPrice: SET_PRICES[4], amount: sets.n4 * SET_PRICES[4] }); }
  if (sets.n3) { goods += sets.n3 * SET_PRICES[3]; lines.push({ kind: 'set', label: 'Set of 3 pots', qty: sets.n3, unitPrice: SET_PRICES[3], amount: sets.n3 * SET_PRICES[3] }); }
  if (sets.singles) { goods += sets.singles * 450; lines.push({ kind: 'single', label: 'Single pot', qty: sets.singles, unitPrice: 450, amount: sets.singles * 450 }); }
  const eligibleInSets = eligibleUnits - sets.singles;
  if (eligibleInSets > 0) lines.push({ kind: 'note', label: `The set offer above already covers ${eligibleInSets} of these pots.` });

  const totalUnits = items.reduce((a, it) => a + (parseInt(it.qty, 10) || 0), 0);
  let shipping = 0, shippingLabel = 'Pickup — free';
  if (fulfilment !== 'pickup') {
    const perPot = fulfilment === 'local' ? 59 : 149;
    if (SHIPPING_RULE === 'LOCKED_CARD') {
      const setFormed = sets.n3 + sets.n4 + sets.n5 > 0;
      // Units that pay per-pot shipping: premium singles (except a 3040 add-on riding with a set),
      // plus eligible singles only when no set was formed (with a set, they are free add-ons).
      let shipUnits = shipUnitsPremium + (has3040 && !setFormed ? items.filter(i => CATALOG[i.pid] && CATALOG[i.pid].sku === 'AAN-3040').reduce((a, i) => a + (parseInt(i.qty, 10) || 0), 0) : 0);
      if (!setFormed) shipUnits += eligibleUnits;
      shipping = shipUnits * perPot;
      shippingLabel = shipUnits === 0 ? 'Free shipping (set offer)' :
        (fulfilment === 'local' ? `Local delivery — Rs ${perPot} per pot` : `Shipping across India — Rs ${perPot} per pot`);
    } else { // FLAT_PER_ORDER (inactive alternative)
      shipping = (goods >= 999 || sets.n3 + sets.n4 + sets.n5 > 0) ? 0 : perPot;
      shippingLabel = shipping === 0 ? 'Free shipping' : (fulfilment === 'local' ? 'Local delivery' : 'Shipping across India');
    }
  }
  return { lines, goods, shipping, shippingLabel, total: goods + shipping, totalUnits,
           seedPackets: sets.n5, rule: SHIPPING_RULE };
}

module.exports = { priceCart, SHIPPING_RULE };
