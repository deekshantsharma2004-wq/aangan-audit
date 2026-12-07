// Business config access — the locked card lives in business_config (versioned rows),
// seeded from price_config_v1.json. SHIPPING_RULE is read from that config, never hard-coded
// at call sites. SET4 offer cap and seed value stay NULL until the founder decides/prices them.
const { query } = require('./db');

let cache = null;
let cacheAt = 0;
// Complete-edit fix (B-17): the cache now expires after 60s. Before, a price
// change only cleared the cache on the one serverless instance that saved
// it — other instances kept serving the old prices until they cold-started.
const CACHE_TTL_MS = 60000;
async function loadConfig(client) {
  const q = client ? client.query.bind(client) : query;
  const r = await q('SELECT version, config FROM business_config WHERE is_active = true LIMIT 1');
  if (!r.rows.length) throw new Error('No active business_config version. Run migrations + seed.');
  cache = { version: r.rows[0].version, ...r.rows[0].config };
  cacheAt = Date.now();
  // Test/deploy override: AANGAN_STOCK_MODE=counted|vendor forces the stock mode
  // without editing the versioned config row (used by the test suite).
  if (process.env.AANGAN_STOCK_MODE) cache.stock_mode = process.env.AANGAN_STOCK_MODE;
  return cache;
}
async function getConfig(client) {
  if (!client && cache && Date.now() - cacheAt < CACHE_TTL_MS) return cache;
  return loadConfig(client);
}
function clearCache() { cache = null; }
module.exports = { loadConfig, getConfig, clearCache };
