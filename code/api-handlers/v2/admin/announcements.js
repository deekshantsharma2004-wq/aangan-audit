// GET/POST /api/v2/admin/announcements — the 4 announcement zones.
// GET returns the full stored config (admin desk); POST saves a validated
// config (content roles) and writes an audit-log row. Text only — the
// storefront renders every zone as text, never HTML.
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  try {
    const admin = await auth.authenticate(req);
    if (req.method === 'GET') { send(res, 200, { announcements: await adminOps.getAnnouncements() }); return; }
    if (req.method === 'POST') { send(res, 200, await adminOps.setAnnouncements(admin, req.body || {})); return; }
    send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } });
  } catch (e) { fail(res, e); }
};
