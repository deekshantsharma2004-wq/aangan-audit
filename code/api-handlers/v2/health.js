// GET /api/v2/health — liveness + DB ping for an uptime monitor
// (complete-edit addition O6: before this, nobody would know if the shop
// went down until a customer complained).
const { query } = require('../../lib/db');
const { send } = require('../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'GET') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  let db = 'down';
  try { await query('SELECT 1'); db = 'up'; } catch (_) {}
  send(res, db === 'up' ? 200 : 503, { ok: db === 'up', db, at: new Date().toISOString() });
};
