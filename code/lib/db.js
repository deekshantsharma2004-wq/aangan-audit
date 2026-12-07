// DB pool — Neon in production (Phase 2, founder signup), local Postgres in Phase 1 tests.
// Connection string ONLY from env (DATABASE_URL). No credentials in code, ever.
const { Pool } = require('pg');

let pool = null;
function getPool() {
  if (!pool) {
    const cs = process.env.DATABASE_URL;
    if (!cs) throw new Error('DATABASE_URL is not set.');
    pool = new Pool({ connectionString: cs, max: 5 });
  }
  return pool;
}
async function query(text, params) { return getPool().query(text, params); }
async function withTx(fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch (_) {}
    throw e;
  } finally { client.release(); }
}
module.exports = { getPool, query, withTx };
