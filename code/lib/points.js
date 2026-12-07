// Mitti Points (Earth Club) — balance buckets + liability. The ledger is append-only;
// balances are always computed, never stored-editable (foundation §5.10).
//
// SETTLE-ON-CONFIRM (founder rules, 2026-11-30): points move ONLY when an admin
// confirms the order (payment verification) — spend and earn both settle in that
// one moment; nothing moves at order-request time. While an order is pending, the
// points it promised are RESERVED (computed from offers_ledger), so two pending
// orders can never promise the same points. Cancel before confirm frees the
// reservation automatically; refund after confirm reverses both sides.
//
// Check-in points carry one extra locked rule: they are REDEEMABLE only after the
// customer has at least one delivered paid order. Redeem rows are generic negative
// entries, so the split is reconstructed by consumption order: redeems consume the
// purchase bucket first, then the check-in bucket (the conservative reading — a
// customer can never spend check-in points early by "using up" purchase points).
const PURCHASE_TYPES = ['earn_purchase', 'earn_referral', 'earn_creator', 'void_refund', 'adjust'];
const CHECKIN_TYPES = ['earn_checkin', 'earn_streak'];

async function buckets(client, customerId) {
  // FIFO lots (fix round R6): every positive ledger row is a lot with its own
  // expiry; redeem rows consume purchase lots first (oldest first), then
  // check-in lots — the locked consumption rule. Lots past expires_at never
  // count, even if the expiry sweeper has not flipped their status yet. This
  // closes the reserved-points expiry shortfall (points that expired while an
  // order sat pending can no longer be spent) without misattributing redeems
  // to newer lots.
  //
  // Complete-edit fix (R7 FIFO residual leak): a redeem may only consume lots
  // that were LIVE at the redeem's own created_at. Before this fix, a redeem
  // silently ate an already-expired lot sitting ahead in the queue, leaving
  // the live balance untouched — the same live points could be spent again
  // until the expiry sweeper flipped the dead lot's status (double-spend up
  // to the per-order cap). Now expired-at-redeem-time lots are skipped.
  //
  // Debt carry (complete-edit, B-08): if a debit cannot be attributed to any
  // lot (e.g. the earn lot it consumed was later voided by a refund), the
  // leftover becomes debt that offsets lots earned afterwards — the balance
  // can go negative on paper and future earns first repay it, so a refund
  // after spending can never leave a free discount behind.
  const r = await client.query(
    `SELECT type, points, expires_at, created_at FROM points_ledger
      WHERE customer_id = $1 AND status = 'available' ORDER BY created_at, id`, [customerId]);
  const now = Date.now();
  const lots = { purchase: [], checkin: [] };
  let debt = 0;
  const consume = (bucket, n, atTime) => {
    let left = n;
    for (const lot of lots[bucket]) {
      if (left <= 0) break;
      if (lot.expiresAt != null && lot.expiresAt <= atTime) continue; // dead at redeem time — never edible
      const take = Math.min(lot.remaining, left);
      lot.remaining -= take; left -= take;
    }
    return left;
  };
  const addLot = (bucket, pts, expiresAt) => {
    let p = pts;
    if (debt > 0) { const off = Math.min(debt, p); debt -= off; p -= off; }
    if (p > 0) lots[bucket].push({ remaining: p, expiresAt });
  };
  for (const row of r.rows) {
    const pts = Number(row.points);
    const atTime = row.created_at ? new Date(row.created_at).getTime() : now;
    if (row.type === 'redeem' || pts < 0) {
      let left = consume('purchase', -pts, atTime);
      if (left > 0) left = consume('checkin', left, atTime);
      if (left > 0) debt += left;
    } else if (PURCHASE_TYPES.includes(row.type)) {
      addLot('purchase', pts, row.expires_at ? new Date(row.expires_at).getTime() : null);
    } else if (CHECKIN_TYPES.includes(row.type)) {
      addLot('checkin', pts, row.expires_at ? new Date(row.expires_at).getTime() : null);
    }
  }
  const sumLive = (bucket) => lots[bucket].reduce((a, l) => a + (l.expiresAt == null || l.expiresAt > now ? l.remaining : 0), 0) - (bucket === 'purchase' ? debt : 0);
  const purchaseAvailable = sumLive('purchase');
  const checkinAvailable = sumLive('checkin');
  const locked = (await client.query(
    "SELECT COALESCE(SUM(points),0)::int AS pts FROM points_ledger WHERE customer_id = $1 AND status = 'locked'", [customerId])).rows[0].pts;
  return {
    // R10 fix: the DISPLAYED available balance never goes below zero (a
    // redeem debt against future earns made it show -20 on the account
    // page). purchaseAvailable/checkinAvailable stay raw — redeemablePoints
    // nets them itself, so redemption math is unchanged.
    available: Math.max(0, purchaseAvailable + checkinAvailable),
    locked: Number(locked),
    purchaseAvailable,
    checkinAvailable,
  };
}

async function hasDeliveredPaidOrder(client, customerId) {
  const r = await client.query(
    `SELECT 1 FROM orders WHERE customer_id = $1 AND status_payment IN ('paid','partially_refunded')
       AND status_fulfilment IN ('delivered','closed','return_received') LIMIT 1`, [customerId]);
  return r.rows.length > 0;
}

// Points promised to still-pending orders (recorded in offers_ledger at checkout,
// settled only at admin confirm). These are RESERVED: no second order may use them.
async function reservedPoints(client, customerId) {
  const r = await client.query(
    `SELECT COALESCE(SUM((ol.components->>'points')::int), 0)::int AS pts
       FROM offers_ledger ol JOIN orders o ON o.id = ol.order_id
      WHERE o.customer_id = $1 AND o.status_payment IN ('pending','verification_pending')
        AND o.status_order NOT IN ('cancelled')`, [customerId]);
  return Number(r.rows[0].pts);
}

// How many points this customer may actually redeem right now.
async function redeemablePoints(client, customerId) {
  const b = await buckets(client, customerId);
  const delivered = await hasDeliveredPaidOrder(client, customerId);
  const reserved = await reservedPoints(client, customerId);
  const raw = b.purchaseAvailable + (delivered ? b.checkinAvailable : 0);
  return { redeemable: Math.max(0, raw - reserved), reserved, buckets: b, deliveredGateOpen: delivered };
}

// Outstanding liability in points (= Rs, 1 point = Rs 1): everything still owed to
// customers = rows in locked/available status (redeem negatives already netted).
// Expired-but-unswept positive lots are NOT owed any more, so they are excluded
// here too (complete-edit fix — before, liability overstated until the sweeper ran).
async function outstandingLiability(client) {
  const q = client ? client.query.bind(client) : require('./db').query;
  const r = await q(`SELECT COALESCE(SUM(points),0)::int AS pts FROM points_ledger
    WHERE status IN ('locked','available') AND (points < 0 OR expires_at IS NULL OR expires_at > now())`);
  return Number(r.rows[0].pts);
}

module.exports = { buckets, hasDeliveredPaidOrder, redeemablePoints, reservedPoints, outstandingLiability, PURCHASE_TYPES, CHECKIN_TYPES };
