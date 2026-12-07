// Phase-3 admin tools:
//   GET  /api/v2/admin/audit-log?entity=&action=&limit=  — audit-log viewer
//   POST /api/v2/admin/sweep-run                          — run all sweepers now
//   GET  /api/v2/admin/export?kind=orders|customers       — CSV download
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  try {
    const admin = await auth.authenticate(req);
    const path = String((req.query && (req.query.tool || req.query.path)) || req.url || '');
    if (path.includes('audit-log')) {
      if (req.method !== 'GET') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
      send(res, 200, await adminOps.listAuditLog(req.query || {})); return;
    }
    if (path.includes('sweep-run')) {
      if (req.method !== 'POST') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
      send(res, 200, await adminOps.runSweepNow(admin)); return;
    }
    if (path.includes('export')) {
      if (req.method !== 'GET') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
      const out = await adminOps.exportCsv(String((req.query && req.query.kind) || 'orders'));
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="' + out.filename + '"');
      res.end(out.csv); return;
    }
    send(res, 404, { error: { code: 'NOT_FOUND', message: 'Not found' } });
  } catch (e) { fail(res, e); }
};
