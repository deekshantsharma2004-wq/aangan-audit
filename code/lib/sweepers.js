// Sweepers — scheduled-job-ready, IDEMPOTENT, dry-run by default.
// Every sweeper: SELECT the affected rows first (that list is the report), and only
// writes when opts.apply is true. Running any sweeper twice with --apply leaves the
// state identical after the first run (proven in the Phase 3 test suite).
// Locked rules served here (foundation §4.6–§4.7, design pack §1.5):
//   - purchase points unlock 8 days after delivery (unlock_at set at earn time)
//   - points expire at expires_at (purchase: 45 days after unlock; check-in: 30 days)
//   - check-in monthly cap is computed from the ledger (no counter to reset) — the
//     rollover sweeper writes the once-a-month bookkeeping/audit record
//   - outstanding liability > Rs 1,000 -> points issuance auto-pauses (never auto-resumes)
//   - unpaid orders past the reservation timeout release their stock reservation
//     via a 'released' movement entry (never a silent count edit)
//   - stale queued WhatsApp jobs are marked 'dropped' — never sent late
const { query, withTx } = require('../lib/db');
const { getConfig } = require('../lib/config');
const opsState = require('../lib/opsState');
const pointsLib = require('../lib/points');

const IST = "AT TIME ZONE 'Asia/Kolkata'";
// Every run function takes {apply} and returns {sweeper, apply, count, affected, ...}.

async function unlockPoints(opts = {}) {
  const due = (await query("SELECT id FROM points_ledger WHERE status = 'locked' AND unlock_at IS NOT NULL AND unlock_at <= now()")).rows;
  if (opts.apply && due.length) await query("UPDATE points_ledger SET status = 'available' WHERE status = 'locked' AND unlock_at IS NOT NULL AND unlock_at <= now()");
  return { sweeper: 'points-unlock', apply: !!opts.apply, count: due.length, affected: due.map(r => r.id) };
}

async function expirePoints(opts = {}) {
  const due = (await query("SELECT id FROM points_ledger WHERE status = 'available' AND expires_at IS NOT NULL AND expires_at <= now()")).rows;
  if (opts.apply && due.length) await query("UPDATE points_ledger SET status = 'expired' WHERE status = 'available' AND expires_at IS NOT NULL AND expires_at <= now()");
  return { sweeper: 'points-expiry', apply: !!opts.apply, count: due.length, affected: due.map(r => r.id) };
}

async function checkinRollover(opts = {}) {
  const month = (await query(`SELECT to_char(now() ${IST}, 'YYYY-MM') AS m`)).rows[0].m;
  const ex = (await query("SELECT 1 FROM audit_log WHERE action = 'checkin.month_rollover' AND entity_id = $1", [month])).rows[0];
  let prev = { checkin_points: 0, checkins: 0 };
  if (!ex) {
    const r = (await query(
      `SELECT COALESCE(SUM(points),0)::int AS pts, COUNT(*)::int AS n FROM points_ledger
        WHERE type IN ('earn_checkin','earn_streak')
          AND date_trunc('month', created_at ${IST}) = date_trunc('month', now() ${IST}) - interval '1 month'`)).rows[0];
    prev = { checkin_points: Number(r.pts), checkins: Number(r.n) };
  }
  const wouldWrite = !ex;
  if (opts.apply && wouldWrite) await query(
    "INSERT INTO audit_log (actor_type, actor_name, action, entity, entity_id, new_value) VALUES ('system','sweeper','checkin.month_rollover','points_ledger',$1,$2)",
    [month, JSON.stringify({ month, previous_month: prev, note: 'Monthly cap is computed from the ledger per calendar month (IST); this entry is the rollover bookkeeping record.' })]);
  return { sweeper: 'checkin-month-rollover', apply: !!opts.apply, count: wouldWrite ? 1 : 0, affected: wouldWrite ? [month] : [], previous_month: prev };
}

async function liabilityCheck(opts = {}) {
  const config = await getConfig();
  const line = (config.points && config.points.liability_pause_rs) ?? 1000;
  const liability = await pointsLib.outstandingLiability();
  const already = await opsState.getPause(null, 'points_paused');
  const over = liability > line;
  let action = 'none';
  if (over && !already) {
    action = 'pause_points_issuance';
    if (opts.apply) {
      await withTx(async (client) => {
        await opsState.setPause(client, 'points_paused', true, 'system-sweeper',
          `auto: outstanding points liability Rs ${liability} is over the Rs ${line} pause line`, true);
        await client.query("INSERT INTO audit_log (actor_type, actor_name, action, entity, entity_id, new_value) VALUES ('system','sweeper','points.liability_pause','ops_state','points_paused',$1)",
          [JSON.stringify({ liability_rs: liability, pause_line_rs: line })]);
      });
    }
  }
  // Never auto-resumes: an admin reviews and clears the pause in Admin > Points & Offers.
  return { sweeper: 'points-liability', apply: !!opts.apply, count: action === 'none' ? 0 : 1, affected: action === 'none' ? [] : ['points_paused'], liability_rs: liability, pause_line_rs: line, action, already_paused: already };
}

async function reservationExpiry(opts = {}) {
  // Complete-edit fix (B-14): in vendor stock mode reservations are audit
  // rows only — inventory.reserved was never incremented, so "releasing"
  // would drive it negative (and the CHECK constraint would fail the whole
  // sweep). Vendor-mode orders simply wait for the admin's confirm/cancel;
  // the pending-order-expiry sweeper below handles abandoned ones.
  const config = await getConfig();
  if ((config.stock_mode || 'vendor') === 'vendor')
    return { sweeper: 'reservation-expiry', apply: !!opts.apply, count: 0, affected: [], note: 'vendor mode: reservations are audit-only, nothing to release' };
  const due = (await query(
    `SELECT r.id, r.order_id, r.sku, r.qty, o.order_number FROM stock_reservations r JOIN orders o ON o.id = r.order_id
      WHERE r.status = 'active' AND r.expires_at <= now() AND o.status_payment IN ('pending','not_initiated','verification_pending')`)).rows;
  if (opts.apply) {
    for (const r of due) {
      await withTx(async (client) => {
        const cur = (await client.query("SELECT status FROM stock_reservations WHERE id = $1 FOR UPDATE", [r.id])).rows[0];
        if (!cur || cur.status !== 'active') return;   // idempotency under concurrency
        await client.query('UPDATE inventory SET reserved = reserved - $2 WHERE sku = $1', [r.sku, r.qty]);
        await client.query("UPDATE stock_reservations SET status = 'expired' WHERE id = $1", [r.id]);
        await client.query("INSERT INTO stock_movements (sku, type, qty_delta, order_id, actor, reason) VALUES ($1,'released',$2,$3,'system-sweeper','reservation expired — order still unpaid')",
          [r.sku, -r.qty, r.order_id]);
        await client.query("UPDATE orders SET status_fulfilment = 'awaiting_reservation', status_order = CASE WHEN status_order = 'created' THEN 'on_hold'::order_axis_enum ELSE status_order END WHERE id = $1", [r.order_id]);
        await client.query("INSERT INTO order_status_history (order_id, axis, from_state, to_state, actor, reason) VALUES ($1,'fulfilment','stock_reserved','awaiting_reservation','system-sweeper','reservation expired — order still unpaid')", [r.order_id]);
      });
    }
  }
  return { sweeper: 'reservation-expiry', apply: !!opts.apply, count: due.length, affected: due.map(r => ({ reservation: r.id, order: r.order_number, sku: r.sku, qty: r.qty })) };
}

async function whatsappFreshness(opts = {}) {
  const config = await getConfig();
  const mins = (config.messaging && config.messaging.job_freshness_minutes) ?? 240;
  // Phase-3 fix (F-02, code-side): while NO WhatsApp sender is configured
  // (Meta env not set — founder activation), queued jobs must NOT silently
  // vanish at the freshness window. They stay queued and visible in Admin
  // (WhatsApp panel + dashboard pending count) until sending is activated.
  // Once the sender env exists, the freshness rule applies as before.
  const senderConfigured = !!(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_NUMBER);
  if (!senderConfigured) {
    const pending = (await query("SELECT id FROM message_jobs WHERE status = 'queued'")).rows;
    return { sweeper: 'whatsapp-freshness', apply: !!opts.apply, count: 0, affected: [], freshness_minutes: mins, sender_configured: false, pending_queued: pending.length, note: 'sender not configured — jobs kept queued (not dropped) until WhatsApp activation' };
  }
  const due = (await query(
    `SELECT id, template_name, recipient FROM message_jobs WHERE status = 'queued' AND created_at <= now() - ($1 || ' minutes')::interval`, [String(mins)])).rows;
  if (opts.apply && due.length) await query(
    `UPDATE message_jobs SET status = 'dropped', payload = payload || $2::jsonb
      WHERE status = 'queued' AND created_at <= now() - ($1 || ' minutes')::interval`,
    [String(mins), JSON.stringify({ dropped_reason: 'stale — freshness window passed; never sent late', dropped_by: 'sweeper' })]);
  return { sweeper: 'whatsapp-freshness', apply: !!opts.apply, count: due.length, affected: due.map(r => r.id), freshness_minutes: mins };
}

// Complete-edit addition (F-01): an order left unpaid for 7 days is cancelled
// automatically, freeing its reserved points and stock. Before this, pending
// orders (and their reserved points) hung forever.
async function pendingOrderExpiry(opts = {}) {
  const ordersSvc = require('./orders');
  const due = (await query(
    `SELECT id, order_number FROM orders
      WHERE status_payment IN ('pending','verification_pending') AND status_order IN ('created','on_hold')
        AND created_at <= now() - interval '7 days'`)).rows;
  if (opts.apply) {
    for (const o of due) {
      try { await ordersSvc.cancelOrder(o.id, 'system-sweeper', { reason: 'auto-cancelled: unpaid for 7 days' }); } catch (_) {}
    }
  }
  return { sweeper: 'pending-order-expiry', apply: !!opts.apply, count: due.length, affected: due.map(r => r.order_number) };
}

// Complete-edit addition (N-02): the referrer's promised 30 Mitti Points are
// actually ISSUED once the friend's order is delivered and 7 days pass with
// no full refund. Before this, the promise in the account copy was never kept.
async function referralReward(opts = {}) {
  const config = await getConfig();
  const rewardPts = (config.referral && config.referral.referrer_points) ?? (config.points && config.points.referral_reward_points) ?? 30;
  const due = (await query(
    `SELECT rf.id, rf.referrer_customer_id, rf.order_id, o.order_number, o.address_snapshot AS referee_addr
       FROM referrals rf JOIN orders o ON o.id = rf.order_id
      WHERE rf.status = 'discount_applied'
        AND o.status_fulfilment IN ('delivered','closed')
        AND o.status_payment IN ('paid','partially_refunded')
        AND EXISTS (SELECT 1 FROM shipments s WHERE s.order_id = o.id
                     AND s.delivered_at IS NOT NULL AND s.delivered_at <= now() - interval '7 days')`)).rows;
  const issued = [], flagged = [];
  if (opts.apply) {
    const paused = await opsState.getPause(null, 'points_paused');
    for (const rf of due) {
      await withTx(async (client) => {
        const cur = (await client.query("SELECT status FROM referrals WHERE id = $1 FOR UPDATE", [rf.id])).rows[0];
        if (!cur || cur.status !== 'discount_applied') return;
        // Basic fraud screen: same delivery address as any referrer order.
        const refAddr = (rf.referee_addr && rf.referee_addr.address) || '';
        let fraud = false;
        if (refAddr) {
          const same = (await client.query(
            `SELECT 1 FROM orders WHERE customer_id = $1 AND address_snapshot->>'address' = $2 LIMIT 1`,
            [rf.referrer_customer_id, refAddr])).rows[0];
          fraud = !!same;
        }
        if (fraud) {
          await client.query("UPDATE referrals SET status = 'void', fraud_flags = fraud_flags || '{\"same_address\":true}'::jsonb WHERE id = $1", [rf.id]);
          flagged.push(rf.order_number);
          return;
        }
        if (!paused) {
          const expireDays = (config.points && config.points.expire_days) || 45;
          await client.query(
            "INSERT INTO points_ledger (customer_id, type, points, order_id, expires_at, status) VALUES ($1,'earn_referral',$2,$3, now() + ($4 || ' days')::interval, 'available')",
            [rf.referrer_customer_id, rewardPts, rf.order_id, String(expireDays)]);
        }
        await client.query("UPDATE referrals SET status = 'points_issued' WHERE id = $1", [rf.id]);
        issued.push(rf.order_number);
      });
    }
  }
  return { sweeper: 'referral-reward', apply: !!opts.apply, count: due.length, affected: due.map(r => r.order_number), issued, flagged };
}

// Complete-edit addition (L-04): webhook events stuck in 'received' (the
// function froze after responding) are reprocessed instead of rotting.
async function webhookReplay(opts = {}) {
  const wh = require('./webhooks');
  const ordersSvc = require('./orders');
  const due = (await query(
    `SELECT id, provider, raw_body FROM webhook_inbox
      WHERE processing_status = 'received' AND signature_valid = true
        AND received_at <= now() - interval '5 minutes' ORDER BY received_at LIMIT 20`)).rows;
  if (opts.apply) {
    for (const ev of due) {
      let payload = {}; try { payload = JSON.parse(ev.raw_body); } catch (_) {}
      if (ev.provider === 'payment') await wh.processPayment(ev.id, payload, ordersSvc.verifyPayment);
      else if (ev.provider === 'meta') await wh.processMeta(ev.id, payload);
    }
  }
  return { sweeper: 'webhook-replay', apply: !!opts.apply, count: due.length, affected: due.map(r => r.id) };
}

const ALL = { 'points-unlock': unlockPoints, 'points-expiry': expirePoints, 'checkin-rollover': checkinRollover,
              'points-liability': liabilityCheck, 'reservation-expiry': reservationExpiry, 'whatsapp-freshness': whatsappFreshness,
              'pending-order-expiry': pendingOrderExpiry, 'referral-reward': referralReward, 'webhook-replay': webhookReplay };
async function runAll(opts = {}) { const out = {}; for (const [name, fn] of Object.entries(ALL)) out[name] = await fn(opts); return out; }
module.exports = { unlockPoints, expirePoints, checkinRollover, liabilityCheck, reservationExpiry, whatsappFreshness, pendingOrderExpiry, referralReward, webhookReplay, ALL, runAll };
