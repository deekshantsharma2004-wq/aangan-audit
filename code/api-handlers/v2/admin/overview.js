// GET /api/v2/admin/overview — skeleton proof of the authenticated, role-gated Admin
// surface: every number computed from real rows (foundation §8.2). Full Admin OS is Phase 4.
const auth = require('../../../lib/auth');
const { query } = require('../../../lib/db');
const orders = require('../../../lib/orders');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'GET') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const admin = await auth.authenticate(req);
    auth.requireRole(admin, ['owner', 'super_admin', 'operations', 'orders', 'inventory', 'support', 'marketing', 'finance', 'content', 'auditor_readonly']);
    const one = async (sql, p) => Number((await query(sql, p)).rows[0].n);
    const win = await orders.rollingWindow({ query }, false).catch(() => ({ sumG: 0, sumO: 0, count: 0 }));
    send(res, 200, {
      admin: { name: admin.name, role: admin.role },
      todays_orders: await one("SELECT COUNT(*)::int AS n FROM orders WHERE created_at::date = (now() AT TIME ZONE 'Asia/Kolkata')::date"),
      pending_payments: await one("SELECT COUNT(*)::int AS n FROM orders WHERE status_payment IN ('pending','verification_pending')"),
      pending_qc: await one("SELECT COUNT(*)::int AS n FROM orders WHERE status_fulfilment = 'qc_pending'"),
      pending_dispatch: await one("SELECT COUNT(*)::int AS n FROM orders WHERE status_fulfilment IN ('packed','dispatch_ready')"),
      low_stock: await one('SELECT COUNT(*)::int AS n FROM inventory WHERE available <= low_stock_threshold'),
      whatsapp_failures: await one("SELECT COUNT(*)::int AS n FROM message_jobs WHERE status IN ('failed','rejected')"),
      rolling5_live: { window_orders: win.count, sumG_rs: win.sumG, sumO_rs: win.sumO, ratio: win.sumG ? +(win.sumO / win.sumG).toFixed(4) : 0 },
    });
  } catch (e) { fail(res, e); }
};
