// LOCAL TEST SERVER ONLY — never deployed. Adapts plain node:http to the Vercel-style
// handlers in api/v2/, preserving the RAW request body for webhook signature checks.
const http = require('http');
const fs = require('fs');
const path = require('path');

const routes = [
  ['GET', /^\/api\/v2\/catalog$/, 'api-handlers/v2/catalog.js'],
  ['GET', /^\/api\/v2\/product\/([a-z0-9-]+)$/, 'api-handlers/v2/product.js', m => ({ slug: m[1] })],
  ['POST', /^\/api\/v2\/price$/, 'api-handlers/v2/price.js'],
  ['POST', /^\/api\/v2\/order$/, 'api-handlers/v2/order.js'],
  ['GET', /^\/api\/v2\/track\/([A-Za-z0-9-]+)$/, 'api-handlers/v2/track.js', m => ({ orderNumber: m[1] })],
  ['POST', /^\/api\/v2\/track$/, 'api-handlers/v2/track.js'],
  ['POST', /^\/api\/v2\/order-cancel$/, 'api-handlers/v2/order-cancel.js'],
  ['POST', /^\/api\/v2\/support$/, 'api-handlers/v2/support.js'],
  ['GET', /^\/api\/v2\/site-settings$/, 'api-handlers/v2/site-settings.js'],
  ['GET', /^\/api\/v2\/announcements$/, 'api-handlers/v2/announcements.js'],
  ['POST', /^\/api\/v2\/newsletter$/, 'api-handlers/v2/newsletter.js'],
  ['GET', /^\/api\/v2\/newsletter\/unsubscribe$/, 'api-handlers/v2/newsletter.js'],
  ['GET', /^\/api\/v2\/health$/, 'api-handlers/v2/health.js'],
  ['GET', /^\/api\/v2\/img\/([0-9a-f-]{36})$/i, 'api-handlers/v2/img.js', m => ({ id: m[1] })],
  // Phase 3 — customer accounts
  ['POST', /^\/api\/v2\/auth\/request-code$/, 'api-handlers/v2/auth/request-code.js'],
  ['POST', /^\/api\/v2\/auth\/verify$/, 'api-handlers/v2/auth/verify.js'],
  ['POST', /^\/api\/v2\/auth\/logout$/, 'api-handlers/v2/auth/logout.js'],
  ['GET', /^\/api\/v2\/account$/, 'api-handlers/v2/account.js'],
  ['POST', /^\/api\/v2\/account\/checkin$/, 'api-handlers/v2/account/checkin.js'],
  ['POST', /^\/api\/v2\/account\/profile$/, 'api-handlers/v2/account/profile.js'],
  ['POST', /^\/api\/v2\/account\/creator-apply$/, 'api-handlers/v2/account/creator-apply.js'],
  ['GET', /^\/api\/v2\/cart$/, 'api-handlers/v2/cart.js'],
  ['POST', /^\/api\/v2\/cart$/, 'api-handlers/v2/cart.js'],
  ['POST', /^\/api\/v2\/cart\/merge$/, 'api-handlers/v2/cart/merge.js'],
  // Phase 1 — admin skeleton
  ['POST', /^\/api\/v2\/admin\/login$/, 'api-handlers/v2/admin/login.js'],
  ['POST', /^\/api\/v2\/admin\/logout$/, 'api-handlers/v2/admin/logout.js'],
  ['POST', /^\/api\/v2\/admin\/change-password$/, 'api-handlers/v2/admin/change-password.js'],
  ['GET', /^\/api\/v2\/admin\/overview$/, 'api-handlers/v2/admin/overview.js'],
  // Phase 3 — Admin OS
  ['GET', /^\/api\/v2\/admin\/dashboard$/, 'api-handlers/v2/admin/dashboard.js'],
  ['GET', /^\/api\/v2\/admin\/orders$/, 'api-handlers/v2/admin/orders.js'],
  ['POST', /^\/api\/v2\/admin\/order-action$/, 'api-handlers/v2/admin/order-action.js'],
  ['GET', /^\/api\/v2\/admin\/products$/, 'api-handlers/v2/admin/products.js'],
  ['POST', /^\/api\/v2\/admin\/products$/, 'api-handlers/v2/admin/products.js'],
  ['POST', /^\/api\/v2\/admin\/product-controls$/, 'api-handlers/v2/admin/product-controls.js'],
  ['POST', /^\/api\/v2\/admin\/inventory$/, 'api-handlers/v2/admin/inventory.js'],
  ['GET', /^\/api\/v2\/admin\/customers$/, 'api-handlers/v2/admin/customers.js'],
  ['POST', /^\/api\/v2\/admin\/customers$/, 'api-handlers/v2/admin/customers.js'],
  ['GET', /^\/api\/v2\/admin\/tickets$/, 'api-handlers/v2/admin/tickets.js'],
  ['POST', /^\/api\/v2\/admin\/tickets$/, 'api-handlers/v2/admin/tickets.js'],
  ['GET', /^\/api\/v2\/admin\/site-settings$/, 'api-handlers/v2/admin/site-settings.js'],
  ['POST', /^\/api\/v2\/admin\/site-settings$/, 'api-handlers/v2/admin/site-settings.js'],
  ['GET', /^\/api\/v2\/admin\/announcements$/, 'api-handlers/v2/admin/announcements.js'],
  ['POST', /^\/api\/v2\/admin\/announcements$/, 'api-handlers/v2/admin/announcements.js'],
  ['GET', /^\/api\/v2\/admin\/offers$/, 'api-handlers/v2/admin/offers.js'],
  ['POST', /^\/api\/v2\/admin\/offers$/, 'api-handlers/v2/admin/offers.js'],
  ['GET', /^\/api\/v2\/admin\/coupons$/, 'api-handlers/v2/admin/coupons.js'],
  ['POST', /^\/api\/v2\/admin\/coupons$/, 'api-handlers/v2/admin/coupons.js'],
  // R20 fix: DELETE/PUT/PATCH -> handler answers 405 (was a generic 404).
  ['DELETE', /^\/api\/v2\/admin\/coupons$/, 'api-handlers/v2/admin/coupons.js'],
  ['PUT', /^\/api\/v2\/admin\/coupons$/, 'api-handlers/v2/admin/coupons.js'],
  ['PATCH', /^\/api\/v2\/admin\/coupons$/, 'api-handlers/v2/admin/coupons.js'],
  ['GET', /^\/api\/v2\/admin\/creators$/, 'api-handlers/v2/admin/creators.js'],
  ['POST', /^\/api\/v2\/admin\/creators$/, 'api-handlers/v2/admin/creators.js'],
  ['GET', /^\/api\/v2\/admin\/whatsapp$/, 'api-handlers/v2/admin/whatsapp.js'],
  ['GET', /^\/api\/v2\/admin\/audit-log$/, 'api-handlers/v2/admin/tools.js', () => ({ tool: 'audit-log' })],
  ['POST', /^\/api\/v2\/admin\/sweep-run$/, 'api-handlers/v2/admin/tools.js', () => ({ tool: 'sweep-run' })],
  ['GET', /^\/api\/v2\/admin\/export$/, 'api-handlers/v2/admin/tools.js', () => ({ tool: 'export' })],
  ['GET', /^\/api\/v2\/admin\/config$/, 'api-handlers/v2/admin/config.js'],
  ['POST', /^\/api\/v2\/admin\/config$/, 'api-handlers/v2/admin/config.js'],
  ['POST', /^\/api\/v2\/admin\/uploads$/, 'api-handlers/v2/admin/uploads.js'],
  ['GET', /^\/api\/v2\/webhooks\/whatsapp$/, 'api-handlers/v2/webhooks/whatsapp.js'],
  ['POST', /^\/api\/v2\/webhooks\/whatsapp$/, 'api-handlers/v2/webhooks/whatsapp.js'],
  ['POST', /^\/api\/v2\/webhooks\/payment$/, 'api-handlers/v2/webhooks/payment.js'],
  ['GET', /^\/api\/v2\/cron\/sweep$/, 'api-handlers/v2/cron/sweep.js'],
];

const server = http.createServer((req, res) => {
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', async () => {
    const raw = Buffer.concat(chunks).toString('utf8');
    const url = new URL(req.url, 'http://localhost');
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (obj) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); };
    res.send = (txt) => { res.end(String(txt)); };
    req.rawBody = raw;
    req.query = Object.fromEntries(url.searchParams.entries());
    req.body = {};
    if (raw) { try { req.body = JSON.parse(raw); } catch (_) {} }
    req.ip = req.socket.remoteAddress;
    for (const [method, re, file, extra] of routes) {
      const m = url.pathname.match(re);
      if (m && req.method === method) {
        if (extra) Object.assign(req.query, extra(m));
        try { await require(path.join(__dirname, file))(req, res); }
        catch (e) { console.error(e); if (!res.writableEnded) { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: { code: 'SERVER', message: 'Server error' } })); } }
        return;
      }
    }
    // /p/:slug — server-injected product meta (mirrors the Vercel rewrite to dispatch)
    if (url.pathname.startsWith('/p/') && req.method === 'GET') {
      req.query.slug = decodeURIComponent(url.pathname.slice(3));
      try { await require(path.join(__dirname, 'api-handlers/v2/product-page.js'))(req, res); }
      catch (e) { console.error(e); if (!res.writableEnded) { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: { code: 'SERVER', message: 'Server error' } })); } }
      return;
    }
    // /c/:cat — server-injected collection meta (mirrors the Vercel rewrite to dispatch)
    if (url.pathname.startsWith('/c/') && req.method === 'GET') {
      req.query.cat = decodeURIComponent(url.pathname.slice(3));
      try { await require(path.join(__dirname, 'api-handlers/v2/collection-page.js'))(req, res); }
      catch (e) { console.error(e); if (!res.writableEnded) { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: { code: 'SERVER', message: 'Server error' } })); } }
      return;
    }
    // static storefront fallback — mirrors vercel.json (cleanUrls + /p/:slug + /c/:cat rewrites)
    let pathname = url.pathname;
    if (pathname.startsWith('/p/')) pathname = '/product.html';
    else if (pathname.startsWith('/c/')) pathname = '/shop.html';
    else if (pathname === '/admin') pathname = '/admin.html';
    else if (!path.extname(pathname) && pathname !== '/') pathname = pathname + '.html';
    const filePath = path.join(__dirname, pathname === '/' ? 'index.html' : pathname);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain' };
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' }); fs.createReadStream(filePath).pipe(res);
    } else if (!url.pathname.startsWith('/api/')) {
      // Phase-3: unknown page -> the real 404.html (same as Vercel static),
      // never a raw JSON error in a customer's browser.
      const nf = path.join(__dirname, '404.html');
      if (fs.existsSync(nf)) { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }); fs.createReadStream(nf).pipe(res); }
      else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Not found' } })); }
    } else { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Not found' } })); }
  });
});
const port = process.env.PORT || 4173;
server.listen(port, () => console.log('aangan v2 local server on :' + port));
