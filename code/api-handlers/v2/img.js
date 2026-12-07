// GET /api/v2/img/:id — serves an admin-uploaded product photo stored in
// admin_uploads (complete-edit addition A6: product photos added from Admin
// live here until object storage exists). Long cache: uploads are immutable.
const { query } = require('../../lib/db');
const { send } = require('../../lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'GET') { send(res, 405, { error: { code: 'METHOD', message: 'Method not allowed' } }); return; }
  try {
    const id = (req.query && req.query.id) || '';
    if (!/^[0-9a-f-]{36}$/i.test(id)) { send(res, 404, { error: { code: 'NOT_FOUND', message: 'Image not found.' } }); return; }
    const row = (await query('SELECT data_url FROM admin_uploads WHERE id = $1', [id])).rows[0];
    if (!row) { send(res, 404, { error: { code: 'NOT_FOUND', message: 'Image not found.' } }); return; }
    const m = String(row.data_url).match(/^data:(image\/(?:png|jpeg|webp));base64,(.*)$/);
    if (!m) { send(res, 404, { error: { code: 'NOT_FOUND', message: 'Image not found.' } }); return; }
    const buf = Buffer.from(m[2], 'base64');
    if (typeof res.status === 'function' && typeof res.send === 'function') {
      res.setHeader('Content-Type', m[1]);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      res.status(200).send(buf);
    } else {
      res.writeHead(200, { 'Content-Type': m[1], 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=86400, immutable' });
      res.end(buf);
    }
  } catch (e) { send(res, 500, { error: { code: 'SERVER_ERROR', message: 'Something went wrong. Please try again.' } }); }
};
