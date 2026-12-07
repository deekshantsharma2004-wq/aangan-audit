// Daily check-in (Earth Club) — locked rules from business_config.points:
// 2 points per day; +5 streak bonus every 7th consecutive day; HARD CAP 50
// check-in points per calendar month (IST); check-in points expire 30 days
// after they are earned; redemption additionally needs a delivered paid order
// (enforced in lib/points.redeemablePoints, not here).
// Check-in issuance respects the points liability pause like every other issuance.
const { withTx } = require('./db');
const { getConfig } = require('./config');
const opsState = require('./opsState');

const IST = "AT TIME ZONE 'Asia/Kolkata'";

async function monthCheckinSum(client, customerId) {
  const r = await client.query(
    `SELECT COALESCE(SUM(points),0)::int AS pts FROM points_ledger
      WHERE customer_id = $1 AND type IN ('earn_checkin','earn_streak')
        AND date_trunc('month', created_at ${IST}) = date_trunc('month', now() ${IST})`, [customerId]);
  return Number(r.rows[0].pts);
}

async function checkin(customerId) {
  const config = await getConfig();
  const P = config.points || {};
  const perDay = P.checkin_per_day ?? 2, streakBonus = P.streak_bonus ?? 5,
        monthlyCap = P.checkin_monthly_cap ?? 50, expireDays = P.checkin_expire_days ?? 30;
  return withTx(async (client) => {
    // Complete-edit fix (B-15): serialise check-ins per customer so two
    // simultaneous taps cannot both pass the "already today" check.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('checkin:' || $1))", [String(customerId)]);
    if (await opsState.getPause(client, 'points_paused'))
      throw Object.assign(new Error('Check-in points are paused right now. Please try again later.'), { code: 'VALIDATION' });
    const today = (await client.query(`SELECT (now() ${IST})::date AS d`)).rows[0].d;
    const already = (await client.query(
      `SELECT 1 FROM points_ledger WHERE customer_id = $1 AND type = 'earn_checkin' AND (created_at ${IST})::date = $2::date LIMIT 1`,
      [customerId, today])).rows[0];
    if (already) throw Object.assign(new Error('You have already checked in today. See you tomorrow!'), { code: 'VALIDATION' });
    const monthSum = await monthCheckinSum(client, customerId);
    if (monthSum >= monthlyCap)
      throw Object.assign(new Error(`You have reached this month's check-in limit of ${monthlyCap} points.`), { code: 'VALIDATION' });
    // Streak: consecutive IST days with a check-in, ending yesterday.
    const days = (await client.query(
      `SELECT DISTINCT (created_at ${IST})::date AS d FROM points_ledger WHERE customer_id = $1 AND type = 'earn_checkin' ORDER BY d DESC LIMIT 400`, [customerId])).rows.map(r => new Date(r.d).getTime());
    let streak = 1;
    let cursor = new Date(today).getTime() - 86400000;
    const daySet = new Set(days);
    while (daySet.has(cursor)) { streak++; cursor -= 86400000; }
    let award = perDay, bonus = 0;
    if (streak % 7 === 0) bonus = streakBonus;
    // Hard monthly cap: the day's total award is clamped so the month never exceeds it.
    award = Math.min(award + bonus, monthlyCap - monthSum);
    const baseAward = Math.min(perDay, award);
    const bonusAward = award - baseAward;
    const expDays = Math.max(1, Math.min(365, parseInt(expireDays, 10) || 30));
    const exp = `now() + interval '${expDays} days'`;
    await client.query(
      `INSERT INTO points_ledger (customer_id, type, points, expires_at, status) VALUES ($1,'earn_checkin',$2, ${exp}, 'available')`,
      [customerId, baseAward]);
    if (bonusAward > 0) await client.query(
      `INSERT INTO points_ledger (customer_id, type, points, expires_at, status) VALUES ($1,'earn_streak',$2, ${exp}, 'available')`,
      [customerId, bonusAward]);
    return { awarded: award, base: baseAward, streakBonus: bonusAward, streakDays: streak, monthTotal: monthSum + award, monthlyCap };
  });
}

module.exports = { checkin, monthCheckinSum };
