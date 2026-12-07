// R9 fix: server-injected meta for /c/:cat collection pages.
// Before, /c/<cat> rewrote to the plain shop template whose canonical
// pointed at /shop — every collection looked like a duplicate of the shop
// and could never rank on its own. This handler serves shop.html with the
// real category's title/description/OG and canonical /c/<slug> injected
// from the DB (same pattern as product-page.js). ANY failure (DB down,
// unknown slug) falls back to the plain template — the page then behaves
// exactly as before (JS fetch + client-side canonical).
const fs = require('fs');
const path = require('path');
const { query } = require('../../lib/db');

const BASE = 'https://aangan-store-v2.vercel.app';

function escHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function readTemplate() {
  const candidates = [
    path.join(__dirname, '..', '..', 'shop.html'),
    path.join(process.cwd(), 'shop.html'),
  ];
  for (const c of candidates) {
    try { return fs.readFileSync(c, 'utf8'); } catch (_) {}
  }
  return null;
}

function sendHtml(res, html) {
  if (typeof res.status === 'function' && typeof res.send === 'function') {
    res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(html);
  } else {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' });
    res.end(html);
  }
}

// Phase 1 M6 fix (2026-12-05): unknown category used to fall back to the
// plain shop template with HTTP 200 (soft-404). When the DB answers and
// the category does not exist (or the slug shape is invalid), serve the
// real 404 page with a 404 status. DB-down still falls back to the
// template (200) — existence is unknown then.
function read404() {
  const candidates = [
    path.join(__dirname, '..', '..', '404.html'),
    path.join(process.cwd(), '404.html'),
  ];
  for (const c of candidates) {
    try { return fs.readFileSync(c, 'utf8'); } catch (_) {}
  }
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Not found — AANGAN</title></head><body><h1>Not found</h1><p>This page does not exist. <a href="/shop.html">Shop all pots</a></p></body></html>';
}

function send404(res) {
  const html = read404();
  if (typeof res.status === 'function' && typeof res.send === 'function') {
    res.status(404).setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(html);
  } else {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' });
    res.end(html);
  }
}

module.exports = async (req, res) => {
  const template = readTemplate();
  if (!template) {
    const loc = '/shop?cat=' + encodeURIComponent((req.query && req.query.cat) || '');
    if (typeof res.status === 'function') { res.status(302).setHeader('Location', loc); res.send(''); }
    else { res.writeHead(302, { Location: loc }); res.end(); }
    return;
  }
  let html = template;
  let notFound = false;
  try {
    const cat = String((req.query && req.query.cat) || '').trim();
    if (cat && !/^[a-z0-9-]+$/.test(cat)) notFound = true;
    if (/^[a-z0-9-]+$/.test(cat)) {
      const r = await query('SELECT slug, name FROM categories WHERE slug = $1', [cat]);
      const c = r.rows[0];
      if (!c) notFound = true;
      if (c) {
        const title = `${c.name} — AANGAN Terracotta`;
        const desc = `${c.name} at AANGAN — terracotta pots and vases, honest prices, sizes exactly as printed. Pot only. Payment confirmed with you before dispatch.`;
        const canon = BASE + '/c/' + c.slug;
        html = html
          .replace(/<title>.*?<\/title>/, '<title>' + escHtml(title) + '</title>')
          .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + escHtml(desc) + '">')
          .replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + escHtml(title) + '">')
          .replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + escHtml(desc) + '">')
          .replace(/<meta name="twitter:title" content="[^"]*">/, '<meta name="twitter:title" content="' + escHtml(title) + '">')
          .replace(/<meta name="twitter:description" content="[^"]*">/, '<meta name="twitter:description" content="' + escHtml(desc) + '">')
          .replace(/<link rel="canonical" id="canon" href="[^"]*">/, '<link rel="canonical" id="canon" href="' + escHtml(canon) + '">');
      }
    }
  } catch (_) {
    html = template; // DB down etc. — plain template, JS handles the rest
    notFound = false;
  }
  if (notFound) { send404(res); return; }
  sendHtml(res, html);
};
