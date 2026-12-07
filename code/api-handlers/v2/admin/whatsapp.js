// GET /api/v2/admin/whatsapp — config status (secret VALUES never returned, only
// set/not-set), template inventory from the design pack, opt-in counts, message-job
// queue with statuses. Sending is INERT until the founder completes Meta onboarding.
const auth = require('../../../lib/auth');
const adminOps = require('../../../lib/adminOps');
const { send, fail } = require('../../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'GET') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    await auth.authenticate(req);
    send(res, 200, await adminOps.whatsappOverview());
  } catch (e) { fail(res, e); }
};
