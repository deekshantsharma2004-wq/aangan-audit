// DB-backed rate limiting (complete-edit fix S-01: before this, admin login,
// sign-in codes, order tracking and order placement had no limits at all).
// One row per key in rate_limits; fixed-window counter with an optional lock.
// Fails OPEN on limiter errors (a limiter hiccup must never take the shop
// down — the DB is the same one the request needs anyway).
const { query } = require('./db');

// hit(key, {max, windowSec, lockSec}) -> {allowed, retryAfterSec}
// Counts this attempt; when count exceeds max inside the window the key locks
// for lockSec (default = windowSec).
async function hit(key, { max, windowSec, lockSec } = {}) {
  try {
    const lock = lockSec || windowSec;
    const r = await query(
      `INSERT INTO rate_limits (key, count, window_start) VALUES ($1, 1, now())
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN rate_limits.window_start <= now() - ($2 || ' seconds')::interval
                      THEN 1 ELSE rate_limits.count + 1 END,
         window_start = CASE WHEN rate_limits.window_start <= now() - ($2 || ' seconds')::interval
                      THEN now() ELSE rate_limits.window_start END
       RETURNING count, window_start, locked_until`,
      [key, String(windowSec)]);
    const row = r.rows[0];
    if (row.locked_until && new Date(row.locked_until) > new Date()) {
      return { allowed: false, retryAfterSec: Math.ceil((new Date(row.locked_until) - Date.now()) / 1000) };
    }
    if (row.count > max) {
      await query("UPDATE rate_limits SET locked_until = now() + ($2 || ' seconds')::interval WHERE key = $1", [key, String(lock)]);
      return { allowed: false, retryAfterSec: lock };
    }
    return { allowed: true, retryAfterSec: 0 };
  } catch (e) {
    console.error('rateLimit fail-open:', e.message);
    return { allowed: true, retryAfterSec: 0 };
  }
}

async function reset(key) {
  try { await query('DELETE FROM rate_limits WHERE key = $1', [key]); } catch (_) {}
}

function tooMany(res, retryAfterSec, message) {
  const { send } = require('./http');
  send(res, 429, { error: { code: 'RATE_LIMITED', message: message || 'Too many tries. Please wait a little and try again.', retryAfterSec } });
}

module.exports = { hit, reset, tooMany };
