// GET /api/v2/site-settings — public storefront settings: mascot name and
// greetings, plus seller/grievance details ONCE the founder provides them
// (empty strings until then — the storefront simply does not show the block).
const adminOps = require('../../lib/adminOps');
const { send, fail } = require('../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'GET') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const s = await adminOps.getSiteSettings();
    // Announcement bar (Phase-3): the bar line's single source of truth is
    // the announcements config (Admin > Announcements). It is mirrored here
    // as announcement_en/hi for the storefront bar; empty = bar hidden.
    const ann = adminOps.publicAnnouncements(await adminOps.getAnnouncements());
    s.announcement_en = ann.bar ? ann.bar.en : '';
    s.announcement_hi = ann.bar ? ann.bar.hi : '';
    // The public WhatsApp contact number comes from the environment (set by
    // the founder at go-live) — empty until then, so no button is shown.
    s.whatsapp_number = process.env.WHATSAPP_NUMBER || '';
    send(res, 200, s);
  }
  catch (e) { fail(res, e); }
};
