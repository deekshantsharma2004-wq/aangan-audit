// Migration runner — applies db/migrations/*.sql in filename order, once each.
// Complete-edit fix (O5/B-19): each file runs inside ONE transaction together
// with its schema_migrations row — a file that fails halfway rolls back
// completely, so a retry starts clean instead of hitting "already exists".
// (ALTER TYPE ... ADD VALUE is allowed inside a transaction on PG12+ as long
// as the new value is not used in the same transaction; migration 008 only
// adds the value, it does not use it.)
const fs = require('fs');
const path = require('path');
const { getPool } = require('../lib/db');

(async () => {
  const pool = getPool();
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const dir = path.join(__dirname, 'migrations');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
  for (const f of files) {
    const done = await pool.query('SELECT 1 FROM schema_migrations WHERE name = $1', [f]);
    if (done.rows.length) { console.log('skip   ', f); continue; }
    const sql = fs.readFileSync(path.join(dir, f), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]);
      await client.query('COMMIT');
      console.log('applied', f);
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {});
      console.error('FAILED ', f, '— rolled back, nothing applied. Fix and re-run.');
      throw e;
    } finally { client.release(); }
  }
  await pool.end();
})().catch(e => { console.error(e); process.exit(1); });
