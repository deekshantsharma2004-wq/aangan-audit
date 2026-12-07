// Complete-edit fix (E2): server-injected product meta for /p/:slug.
// Crawlers and share previews do not run JS, so the title/description/OG/
// JSON-LD must be in the HTML itself. This handler serves product.html with
// the real product's meta injected from the DB. ANY failure (DB down, slug
// missing) falls back to the plain template — the page then behaves exactly
// as before (JS fetch). No ratings/reviews (we have none) and NO availability
// claim (67 vendor-fulfilled designs are not physically verified).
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
    path.join(__dirname, '..', '..', 'product.html'),
    path.join(process.cwd(), 'product.html'),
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

// Phase 1 M6 fix (2026-12-05): an unknown slug used to fall back to the
// plain template with HTTP 200 (soft-404). When the DB answers and the
// product does not exist, serve the real 404 page with a 404 status.
// DB-down still falls back to the template (200) — existence is unknown
// then, and a false 404 for every product would be worse.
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
    // Template missing from the bundle — send the browser to the static page.
    if (typeof res.status === 'function') { res.status(302).setHeader('Location', '/product?slug=' + encodeURIComponent((req.query && req.query.slug) || '')); res.send(''); }
    else { res.writeHead(302, { Location: '/product?slug=' + encodeURIComponent((req.query && req.query.slug) || '') }); res.end(); }
    return;
  }
  let html = template;
  let notFound = false;
  try {
    const slug = String((req.query && req.query.slug) || '').trim();
    if (slug) {
      const r = await query(
        `SELECT p.creative_name, p.kind, p.size_display, p.size_printed, p.price_paise, p.description, p.slug
           FROM products p WHERE p.slug = $1 AND p.publication_status = 'published'`, [slug]);
      const p = r.rows[0];
      if (!p) notFound = true;
      if (p) {
        const imgs = (await query(
          "SELECT file_ref FROM product_images WHERE product_id = (SELECT id FROM products WHERE slug = $1) AND is_current = true AND officer_status = 'approved' ORDER BY sort_order, created_at LIMIT 1",
          [slug])).rows;
        const kindWord = p.kind === 'vase' ? 'Vase' : 'Pot';
        const title = `${p.creative_name} — Terracotta ${kindWord} · AANGAN`;
        const size = p.size_display || p.size_printed || '';
        const desc = `${p.creative_name} — terracotta ${kindWord.toLowerCase()} at AANGAN. Size ${size}, pot only, honest price. Payment confirmed with you before dispatch.`;
        const img = imgs[0] && imgs[0].file_ref ? (String(imgs[0].file_ref).startsWith('http') ? imgs[0].file_ref : BASE + imgs[0].file_ref) : BASE + '/img/brand/og-image.jpg';
        const canon = BASE + '/p/' + p.slug;
        const priceRs = Math.round(Number(p.price_paise) / 100);
        const ld = {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: p.creative_name,
          description: desc,
          image: img,
          url: canon,
          brand: { '@type': 'Brand', name: 'AANGAN' },
          offers: { '@type': 'Offer', url: canon, priceCurrency: 'INR', price: priceRs },
        };
        // Non-visual perf fix (2026-12-02): preload the first product photo
        // (the LCP image) so the browser discovers it in the initial HTML
        // instead of after the JS catalogue fetch.
        const firstImgPath = imgs[0] && imgs[0].file_ref && String(imgs[0].file_ref).startsWith('/') ? String(imgs[0].file_ref) : null;
        html = html
          .replace(/<title>.*?<\/title>/, '<title>' + escHtml(title) + '</title>')
          .replace('</head>', (firstImgPath ? '<link rel="preload" as="image" href="' + escHtml(firstImgPath) + '" fetchpriority="high">' : '') + '</head>')
          .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + escHtml(desc) + '">')
          .replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + escHtml(title) + '">')
          .replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + escHtml(desc) + '">')
          .replace(/<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="' + escHtml(img) + '">')
          .replace(/<meta name="twitter:title" content="[^"]*">/, '<meta name="twitter:title" content="' + escHtml(title) + '">')
          .replace(/<meta name="twitter:description" content="[^"]*">/, '<meta name="twitter:description" content="' + escHtml(desc) + '">')
          .replace(/<meta name="twitter:image" content="[^"]*">/, '<meta name="twitter:image" content="' + escHtml(img) + '">')
          .replace(/<link rel="canonical" id="canon" href="[^"]*">/, '<link rel="canonical" id="canon" href="' + escHtml(canon) + '">')
          .replace('</head>', '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script></head>');
      }
    }
  } catch (_) {
    html = template; // DB down etc. — plain template, JS handles the rest
    notFound = false;
  }
  if (notFound) { send404(res); return; }
  sendHtml(res, html);
};
