// GET /api/v2/announcements — public view of the 4 admin announcement
// zones (bar, home poster, card badges, product offer box). Only zones
// that are ON, inside their date window and non-empty are returned;
// everything else is absent so the storefront simply hides it.
const adminOps = require('../../lib/adminOps');
const { send, fail } = require('../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'GET') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const cfg = await adminOps.getAnnouncements();
    send(res, 200, adminOps.publicAnnouncements(cfg));
  } catch (e) { fail(res, e); }
};
