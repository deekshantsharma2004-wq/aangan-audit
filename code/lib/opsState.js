// Ops pause switches (ops_state table) — the locked programme triggers live here as
// DATA, never as code edits: points liability pause (Rs 1,000 line), seeds pause,
// referral pause. Read inside the order transaction; written by Admin or the sweeper,
// always with a named actor + reason, always audited by the caller.
const KEYS = ['points_paused', 'seeds_paused', 'referral_paused'];

async function getPause(client, key) {
  const q = client ? client.query.bind(client) : require('./db').query;
  const r = await q('SELECT value FROM ops_state WHERE key = $1', [key]);
  const v = r.rows[0] && r.rows[0].value;
  return !!(v && v.paused);
}
async function getAllPauses(client) {
  const q = client ? client.query.bind(client) : require('./db').query;
  const r = await q('SELECT key, value, updated_by, updated_at FROM ops_state WHERE key = ANY($1)', [KEYS]);
  const out = {};
  for (const k of KEYS) out[k] = { paused: false };
  for (const row of r.rows) out[row.key] = { ...row.value, updated_by: row.updated_by, updated_at: row.updated_at };
  return out;
}
async function setPause(client, key, paused, actor, reason, auto = false) {
  if (!KEYS.includes(key)) throw Object.assign(new Error('Unknown pause switch: ' + key), { code: 'VALIDATION' });
  const value = { paused: !!paused, reason: reason || null, by: actor, at: new Date().toISOString(), auto: !!auto };
  await client.query(
    `INSERT INTO ops_state (key, value, updated_by, updated_at) VALUES ($1,$2,$3,now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [key, JSON.stringify(value), actor]);
  return value;
}
module.exports = { KEYS, getPause, getAllPauses, setPause };
