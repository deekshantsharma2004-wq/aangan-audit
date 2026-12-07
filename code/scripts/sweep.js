#!/usr/bin/env node
// Sweeper runner — DRY-RUN BY DEFAULT. Nothing is written unless --apply is passed.
// Usage:
//   node scripts/sweep.js                  -> dry-run ALL sweepers, print the report
//   node scripts/sweep.js points-unlock    -> dry-run one sweeper
//   node scripts/sweep.js --all --apply    -> apply all (idempotent; safe to re-run)
//   node scripts/sweep.js reservation-expiry --apply
// Schedule-ready: a cron/systemd timer only needs to call this with --apply.
const sweepers = require('../lib/sweepers');
const { getPool } = require('../lib/db');

(async () => {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const name = args.find(a => !a.startsWith('--')) || 'all';
  if (!apply) console.log('DRY RUN — no changes will be written. Pass --apply to apply.');
  let out;
  if (name === 'all') out = await sweepers.runAll({ apply });
  else if (sweepers.ALL[name]) out = { [name]: await sweepers.ALL[name]({ apply }) };
  else { console.error('Unknown sweeper:', name, '— known:', Object.keys(sweepers.ALL).join(', '), 'or all'); process.exit(2); }
  console.log(JSON.stringify(out, null, 2));
  await getPool().end();
})().catch(e => { console.error(e); process.exit(1); });
