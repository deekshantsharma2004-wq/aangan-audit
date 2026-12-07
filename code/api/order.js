// DISABLED 2026-11-30 (fix round, user-test round 6 blocker #2): the v1
// /api/order endpoint created orders with NO database save (fake order numbers,
// qty 0/-5/"abc" silently became 1 pot). It is permanently disabled — all
// ordering goes through POST /api/v2/order (DB-backed, server-repriced).
// The old handler body was removed; api/_catalog.js + api/_pricing.js remain
// only as test fixtures for tests/run-tests.js price-regression checks.
module.exports = async (req, res) => {
  res.status(410).json({ error: { code: 'GONE', message: 'This endpoint is retired. Please use /api/v2/order.' } });
};
