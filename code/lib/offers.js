// Offers: per-order caps + points redeem cap + ROLLING-5 prospective check.
// Spec: M4_PREP_2026-11-13.md §1 (caps) and §2 (ROLLING-5), foundation §4.5–§4.7.
// All maths in whole RUPEES exactly as the spec is written (catalogue money is whole
// rupees; paise conversion happens at the order boundary).
//
// Order of application (§2.3): per-order caps first, then the points redeem cap
// (lower of 50 points / 10% of goods, min goods Rs 699, never against shipping),
// then the rolling allowance A. Allocation gives the allowance to referral FIRST
// (a promise already made), then points, then coupon — so coupon is trimmed first,
// referral last. Per-order caps are Rs 50 for every basket type (Set5 Rs 62),
// aligned 2026-11-30 (fix round R6) to the founder points rule: up to 50 points
// redeemed per order on goods >= Rs 699. The ROLLING-5 allowance remains the
// rolling liability guard on top of these caps.

function perOrderCapRs(plan, config) {
  const caps = config.offers_caps;
  let cap = 0;
  if (plan.n3) cap += caps.set_of_3_offer_cap_rs * plan.n3;
  if (plan.n5) cap += caps.set_of_5_offer_cap_rs * plan.n5;
  if (plan.n4) cap += (caps.set_of_4_offer_cap_rs == null ? 0 : caps.set_of_4_offer_cap_rs) * plan.n4;
  if (!plan.n3 && !plan.n4 && !plan.n5) cap = caps.single_offer_cap_rs; // single-type basket
  return cap;
}

function pointsRedeemCapRs(goodsRs, config) {
  if (goodsRs < config.offers_caps.points_min_goods_to_redeem) return 0;
  // Phase-3 fix (F-10): the Admin "Max points / order" field writes
  // config.points.redeem_max_per_order — the engine now actually reads it
  // (was hard-coded 50, so the field changed nothing). Default stays 50.
  const maxPerOrder = (config.points && config.points.redeem_max_per_order != null)
    ? Math.max(0, Math.floor(Number(config.points.redeem_max_per_order)) || 0) : 50;
  return Math.min(maxPerOrder, Math.floor(goodsRs * 0.10)); // 1 point = Rs 1
}

// allocate(proposed, allowance): referral first claim, then points, then coupon.
// Complete-edit fix (B-04): every component is clamped at zero — a negative
// proposal can never turn the discount upside down or inflate redeemable.
function allocate(proposed, allowanceRs) {
  let left = Math.max(0, allowanceRs);
  const referral = Math.min(Math.max(0, proposed.referral || 0), left); left -= referral;
  const points = Math.min(Math.max(0, proposed.points || 0), left); left -= points;
  const coupon = Math.min(Math.max(0, proposed.coupon || 0), left); left -= coupon;
  return { referral, points, coupon, total: referral + points + coupon };
}

// Full checkout offer pipeline. window = {sumG, sumO} over the last 9 completed
// orders (Rs); with the candidate order the rolling window is 10 (config truth).
function applyOffers({ goodsRs, plan, proposed, window, config }) {
  const steps = [];
  // 0) normalise: no component may be negative or fractional (B-04/B-13)
  proposed = {
    referral: Math.max(0, Math.floor(proposed.referral || 0)),
    points: Math.max(0, Math.floor(proposed.points || 0)),
    coupon: Math.max(0, Math.floor(proposed.coupon || 0)),
  };
  // 1) points redeem cap clamps the points component before anything else
  const pCap = pointsRedeemCapRs(goodsRs, config);
  const afterRedeemCap = { ...proposed, points: Math.min(proposed.points || 0, pCap) };
  if ((proposed.points || 0) > pCap) steps.push(`points clamped by redeem cap to Rs ${pCap}`);
  // 2) per-order cap
  const cap = perOrderCapRs(plan, config);
  const afterCap = allocate(afterRedeemCap, cap);
  if (afterCap.total < (afterRedeemCap.referral || 0) + (afterRedeemCap.points || 0) + (afterRedeemCap.coupon || 0))
    steps.push(`per-order cap Rs ${cap} applied`);
  // 3) ROLLING-5 prospective allowance
  const A = Math.max(0, Math.floor(0.05 * (window.sumG + goodsRs)) - window.sumO);
  const final = allocate(afterCap, A);
  if (final.total < afterCap.total) steps.push(`ROLLING-5 allowance Rs ${A} applied`);
  const proposedTotal = (proposed.referral || 0) + (proposed.points || 0) + (proposed.coupon || 0);
  return {
    applied: final, allowance: A, perOrderCap: cap, pointsRedeemCap: pCap,
    trimmed: final.total < proposedTotal, steps,
  };
}

module.exports = { perOrderCapRs, pointsRedeemCapRs, allocate, applyOffers };
