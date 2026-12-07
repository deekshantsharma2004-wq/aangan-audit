// GET  /api/v2/admin/tickets — support tickets with order + customer context
// POST /api/v2/admin/tickets {ticketId, status, decision, resolution}
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  try {
    const admin = await auth.authenticate(req);
    if (req.method === 'GET') { send(res, 200, { tickets: await adminOps.listTickets() }); return; }
    if (req.method === 'POST') {
      const b = req.body || {};
      send(res, 200, await adminOps.updateTicket(admin, b.ticketId, b)); return;
    }
    send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } });
  } catch (e) { fail(res, e); }
};
