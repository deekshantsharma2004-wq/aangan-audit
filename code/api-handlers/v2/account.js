// GET /api/v2/account — the signed-in customer's own record from the DB:
// profile, their orders (the system of record — never device-local history),
// Mitti Points (available + locked + redeemable + ledger with unlock/expiry dates),
// referral code + referral statuses, addresses, creator status.
const customerAuth = require('../../lib/customerAuth');
const pointsLib = require('../../lib/points');
const { getConfig } = require('../../lib/config');
const { query } = require('../../lib/db');
const { send, fail, money } = require('../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'GET') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const cust = await customerAuth.authenticateCustomer(req);
    const [orders, ledger, addrs, refs, creator] = await Promise.all([
      query(`SELECT o.order_number, o.goods_paise, o.shipping_paise, o.discount_paise, o.total_paise, o.seed_packets,
                    o.status_order, o.status_payment, o.status_fulfilment, o.fulfilment, o.created_at,
                    o.replacement_of,
                    (SELECT r.order_number FROM orders r WHERE r.replacement_of = o.id LIMIT 1) AS replacement_order_number,
                    (SELECT o2.order_number FROM orders o2 WHERE o2.id = o.replacement_of) AS replaced_order_number,
                    (SELECT rf.status FROM refunds rf WHERE rf.order_id = o.id AND rf.status <> 'failed' ORDER BY rf.initiated_at DESC LIMIT 1) AS refund_status,
                    (SELECT rf.amount_paise FROM refunds rf WHERE rf.order_id = o.id AND rf.status <> 'failed' ORDER BY rf.initiated_at DESC LIMIT 1) AS refund_amount_paise
               FROM orders o WHERE o.customer_id = $1 ORDER BY o.created_at DESC LIMIT 50`, [cust.id]),
      query('SELECT id, type, points, status, unlock_at, expires_at, order_id, created_at FROM points_ledger WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 100', [cust.id]),
      query('SELECT * FROM customer_addresses WHERE customer_id = $1 ORDER BY is_default DESC, created_at', [cust.id]),
      query('SELECT id, code, status, created_at FROM referrals WHERE referrer_customer_id = $1 ORDER BY created_at DESC LIMIT 50', [cust.id]),
      query('SELECT status, unique_code FROM creators WHERE customer_id = $1', [cust.id]),
    ]);
    const red = await pointsLib.redeemablePoints({ query }, cust.id);
    const code = await customerAuth.getOrCreateReferralCode(cust.id);
    // Check-in button state (S37): has today's check-in happened, and how
    // much of this month's cap is used — so the button can show its state.
    const config = await getConfig();
    const monthlyCap = (config.points && config.points.checkin_monthly_cap) ?? 50;
    const ck = (await query(
      `SELECT COALESCE(SUM(points),0)::int AS month_total,
              EXISTS (SELECT 1 FROM points_ledger WHERE customer_id = $1 AND type = 'earn_checkin'
                        AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = (now() AT TIME ZONE 'Asia/Kolkata')::date) AS today_done
         FROM points_ledger
        WHERE customer_id = $1 AND type IN ('earn_checkin','earn_streak')
          AND date_trunc('month', created_at AT TIME ZONE 'Asia/Kolkata') = date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata')`,
      [cust.id])).rows[0];
    // Phase-3 smartness: order items (public pids) so the account page can
    // offer "Order again" without another round-trip; set price lines are
    // not orderable items, members/addons/singles/per-set lines are.
    const orderIds = orders.rows.map(o => o.order_number);
    let itemsByOrder = {};
    if (orders.rows.length) {
      const ids = (await query('SELECT id, order_number FROM orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 50', [cust.id])).rows;
      const idList = ids.map(r => r.id);
      const itemRows = idList.length ? (await query(
        `SELECT oi.order_id, p.public_pid AS pid, oi.qty FROM order_items oi
           JOIN products p ON p.id = oi.product_id
          WHERE oi.order_id = ANY($1::uuid[]) AND oi.line_type <> 'set_price_line'`, [idList])).rows : [];
      const numById = Object.fromEntries(ids.map(r => [r.id, r.order_number]));
      for (const it of itemRows) {
        const num = numById[it.order_id]; if (!num) continue;
        (itemsByOrder[num] = itemsByOrder[num] || []).push({ pid: it.pid, qty: it.qty });
      }
    }
    // Points expiring soon (next 7 days) — powers the expiry nudge.
    const expiring = (await query(
      `SELECT COALESCE(SUM(points),0)::int AS pts, MIN(expires_at) AS next_expiry
         FROM points_ledger WHERE customer_id = $1 AND status = 'available' AND points > 0
          AND expires_at IS NOT NULL AND expires_at > now() AND expires_at <= now() + interval '7 days'`, [cust.id])).rows[0];
    send(res, 200, {
      customer: { id: cust.id, name: cust.name, phone: cust.phone, email: cust.email },
      orders: orders.rows.map(o => ({ ...o, total: money(o.total_paise), goods: money(o.goods_paise), shipping: money(o.shipping_paise), discount: money(o.discount_paise), items: itemsByOrder[o.order_number] || [] })),
      points: {
        available: Math.max(0, red.buckets.available), locked: Math.max(0, red.buckets.locked),
        redeemable: red.redeemable,
        checkin_available: Math.max(0, red.buckets.checkinAvailable),
        checkin_gate: red.deliveredGateOpen ? 'open' : 'Check-in points become usable after your first delivered order.',
        checkin_today: !!(ck && ck.today_done),
        checkin_month_total: ck ? Number(ck.month_total) : 0,
        checkin_monthly_cap: monthlyCap,
        expiring_soon: expiring ? Number(expiring.pts) : 0,
        next_expiry: expiring ? expiring.next_expiry : null,
        ledger: ledger.rows,
      },
      referral: { code, referrals: refs.rows,
        rule: 'Your friend gets Rs 30 off their first set order of Rs 899 or more. You earn 30 Mitti Points after their order is delivered and 7 days pass with no return.' },
      addresses: addrs.rows,
      creator: creator.rows[0] || null,
    });
  } catch (e) { fail(res, e); }
};
