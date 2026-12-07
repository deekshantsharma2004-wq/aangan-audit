// GET /api/v2/cron/sweep — Vercel Cron entry (fix round R6: the sweepers
// existed but nothing ever ran them). Complete-edit fix (B-12/O3): runs ALL
// sweepers, not just unlock+expiry — liability auto-pause, reservation
// expiry, WhatsApp freshness, pending-order expiry, referral rewards and
// webhook replay were previously dead in production. Auth: Vercel sends
// "Authorization: Bearer <CRON_SECRET>" when CRON_SECRET is set as an env
// var; without the env var the endpoint refuses to run (fail closed).
const sweepers = require('../../../lib/sweepers');
const { query } = require('../../../lib/db');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  const secret = process.env.CRON_SECRET || '';
  const auth = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
  if (!secret || auth !== 'Bearer ' + secret) {
    send(res, 401, { error: { code: 'UNAUTHORIZED', message: 'Cron secret required.' } });
    return;
  }
  try {
    const results = await sweepers.runAll({ apply: true });
    const summary = {};
    for (const [name, r] of Object.entries(results)) summary[name] = r.count;
    // The dashboard shows "last sweep" from this record (L-03).
    await query("INSERT INTO audit_log (actor_type, actor_name, action, entity, entity_id, new_value) VALUES ('system','cron','sweeper.run','sweepers','cron',$1)",
      [JSON.stringify(summary)]).catch(() => {});
    send(res, 200, { ok: true, sweepers: summary });
  } catch (e) { fail(res, e); }
};
