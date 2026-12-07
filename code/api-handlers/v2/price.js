// POST /api/v2/price {items:[{pid,qty}], fulfilment, pincode, offers?}
// Same response shape as the live API (frontend does not change) + paise mirrors.
// Fix round R6 additions: setSavings (what the set offer saves vs single prices)
// and offersPreview — when the customer is signed in and sends offers
// {points, referralCode}, the exact deduction placeOrder would apply is
// computed read-only so checkout can show it BEFORE the order is placed.
const { query } = require('../../lib/db');
const { getConfig } = require('../../lib/config');
const { priceCart } = require('../../lib/pricing');
const customerAuth = require('../../lib/customerAuth');
const orders = require('../../lib/orders');
const { send, fail, money } = require('../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const config = await getConfig();
    const rows = (await query('SELECT public_pid, sku, price_paise, per_set, set_eligible_base FROM products')).rows;
    const catalog = {};
    for (const r of rows) catalog[r.public_pid] = { sku: r.sku, price: r.price_paise / 100, perSet: r.per_set, eligibleBase: r.set_eligible_base };
    const b = req.body || {};
    const out = priceCart(b.items, b.fulfilment || 'pickup', b.pincode || '', catalog, config);
    // R8 fix: savings vs the pots' OWN prices (per-pot edits included),
    // not vs a uniform base price.
    const planCost = out.goods - out.premiumGoods;
    const setSavings = Math.max(0, out.eligibleListTotal - planCost);
    let offersPreview = null;
    // Rebuild 2026-12-02 (S34): coupon codes preview too — signed-in for
    // points/referral, guest-allowed for coupons (same rule as order time).
    if (b.offers && (b.offers.points || b.offers.referralCode || b.offers.couponCode)) {
      try {
        let custId = null;
        try { custId = (await customerAuth.authenticateCustomer(req)).id; } catch (_) { custId = null; }
        const result = await orders.previewOffers(custId, out, b.offers);
        if (result) {
          offersPreview = {
            pointsRs: result.applied.points, referralRs: result.applied.referral, couponRs: result.applied.coupon,
            totalDiscountRs: result.applied.total, trimmed: result.trimmed,
            payableRs: out.goods - result.applied.total + out.shipping,
          };
        }
      } catch (_) { offersPreview = null; } // bad token: no preview, order path still validates
    }
    // Points this order will earn (same rule as verifyPayment: per-pot,
    // capped per order) so the bag can show it before the order is placed.
    // Phase-3 fix (F-06): per-set pots count by their REAL component count
    // (set_components length — settlement counts component_manifest), not a
    // hard-coded 2; quantities use the same strict rule as pricing (garbage
    // counts 0 here, pricing itself still rejects it); and while points
    // issuance is PAUSED the preview promises 0, exactly like settlement.
    const perPot = (config.points && config.points.earn_per_pot) || 10;
    const maxEarn = (config.points && config.points.earn_max_per_order) || 50;
    const { strictQty } = require('../../lib/pricing');
    const compRows = (await query('SELECT public_pid, set_components FROM products WHERE per_set = true')).rows;
    const compCount = {};
    for (const r of compRows) compCount[r.public_pid] = Array.isArray(r.set_components) ? Math.max(1, r.set_components.length) : 1;
    const potCount = (b.items || []).reduce((a, it) => {
      const q = strictQty(it.qty) || 0;
      const per = (catalog[it.pid] && catalog[it.pid].perSet) ? (compCount[it.pid] || 1) : 1;
      return a + q * per;
    }, 0);
    const opsState = require('../../lib/opsState');
    const pointsPaused = await opsState.getPause(null, 'points_paused').catch(() => false);
    const pointsEarn = pointsPaused ? 0 : Math.min(maxEarn, potCount * perPot);
    send(res, 200, {
      lines: out.lines, goods: out.goods, shipping: out.shipping, shippingLabel: out.shippingLabel, shippingLabelHi: out.shippingLabelHi,
      total: out.total, totalUnits: out.totalUnits, seedPackets: out.seedPackets, rule: out.rule,
      setSavings, pointsEarn,
      // Phase-3 cart progress line: the live redeem threshold, so the cart
      // can say honestly how far this order is from using points.
      pointsRedeemMin: Number((config.offers_caps || {}).points_min_goods_to_redeem) || 699,
      plan: { n3: out.plan.n3, n4: out.plan.n4, n5: out.plan.n5, addons: out.plan.addons, eligibleUnits: out.plan.eligibleUnits },
      offersPreview,
      configVersion: config.version,
      goodsMoney: money(out.goodsPaise), shippingMoney: money(out.shippingPaise), totalMoney: money(out.totalPaise),
    });
  } catch (e) {
    if (e.status) { fail(res, e); return; }
    // Complete-edit fix (B-21): pricing validation messages are customer-safe,
    // but raw DB/runtime errors must never reach the customer (they used to
    // leak texts like "DATABASE_URL is not set").
    const internal = /DATABASE_URL|ECONN|ENOTFOUND|password|relation|column|syntax|Cannot read|undefined/i.test(String(e.message || ''))
      || (e.code && /^[0-9A-Z]{5}$/.test(String(e.code)));
    if (internal) { fail(res, e); return; }
    send(res, 400, { error: { code: 'VALIDATION', message: e.message } });
  }
};
