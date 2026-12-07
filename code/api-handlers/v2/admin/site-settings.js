// GET/POST /api/v2/admin/site-settings — mascot name/greetings + seller and
// grievance details (owner only; the founder fills these in from Admin).
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  try {
    const admin = await auth.authenticate(req);
    if (req.method === 'GET') { send(res, 200, { settings: await adminOps.getSiteSettings() }); return; }
    if (req.method === 'POST') { send(res, 200, await adminOps.setSiteSettings(admin, req.body || {})); return; }
    send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } });
  } catch (e) { fail(res, e); }
};
