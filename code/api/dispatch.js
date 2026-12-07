// Vercel dispatcher for ALL /api/v2/* routes — ONE serverless function
// (Hobby plan allows max 12; 32 separate handlers would not deploy).
// vercel.json rewrites /api/v2/:path* -> /api/dispatch?path=:path*.
// The real handlers live in api-handlers/v2/ (outside api/, so Vercel does not
// turn each into its own function). Local dev uses server.js with the same table.
// Complete-edit fix (B-10): the body parser is DISABLED and the raw stream is
// read here, so webhook HMAC checks run against the exact bytes the provider
// signed. Before, JSON.stringify(req.body) rebuilt the body and signatures
// could never match in production.
const routes = [
  ['GET', /^catalog$/, 'catalog.js'],
  ['GET', /^product\/([a-z0-9-]+)$/, 'product.js', m => ({ slug: m[1] })],
  ['GET', /^product$/, 'product.js'],
  ['GET', /^p-page$/, 'product-page.js'],
  ['GET', /^c-page$/, 'collection-page.js'],
  ['POST', /^price$/, 'price.js'],
  ['POST', /^order$/, 'order.js'],
  ['GET', /^track\/([A-Za-z0-9-]+)$/, 'track.js', m => ({ orderNumber: m[1] })],
  ['GET', /^track$/, 'track.js'],
  ['POST', /^track$/, 'track.js'],
  ['POST', /^order-cancel$/, 'order-cancel.js'],
  ['POST', /^support$/, 'support.js'],
  ['GET', /^site-settings$/, 'site-settings.js'],
  ['GET', /^announcements$/, 'announcements.js'],
  ['POST', /^newsletter$/, 'newsletter.js'],
  ['GET', /^newsletter\/unsubscribe$/, 'newsletter.js'],
  ['GET', /^health$/, 'health.js'],
  ['GET', /^img\/([0-9a-f-]{36})$/i, 'img.js', m => ({ id: m[1] })],
  ['POST', /^auth\/request-code$/, 'auth/request-code.js'],
  ['POST', /^auth\/verify$/, 'auth/verify.js'],
  ['POST', /^auth\/logout$/, 'auth/logout.js'],
  ['GET', /^account$/, 'account.js'],
  ['POST', /^account\/checkin$/, 'account/checkin.js'],
  ['POST', /^account\/profile$/, 'account/profile.js'],
  ['POST', /^account\/creator-apply$/, 'account/creator-apply.js'],
  ['GET', /^cart$/, 'cart.js'],
  ['POST', /^cart$/, 'cart.js'],
  ['POST', /^cart\/merge$/, 'cart/merge.js'],
  ['POST', /^admin\/login$/, 'admin/login.js'],
  ['POST', /^admin\/logout$/, 'admin/logout.js'],
  ['POST', /^admin\/change-password$/, 'admin/change-password.js'],
  ['GET', /^admin\/overview$/, 'admin/overview.js'],
  ['GET', /^admin\/dashboard$/, 'admin/dashboard.js'],
  ['GET', /^admin\/orders$/, 'admin/orders.js'],
  ['POST', /^admin\/order-action$/, 'admin/order-action.js'],
  ['GET', /^admin\/products$/, 'admin/products.js'],
  ['POST', /^admin\/products$/, 'admin/products.js'],
  ['POST', /^admin\/product-controls$/, 'admin/product-controls.js'],
  ['POST', /^admin\/inventory$/, 'admin/inventory.js'],
  ['GET', /^admin\/customers$/, 'admin/customers.js'],
  ['POST', /^admin\/customers$/, 'admin/customers.js'],
  ['GET', /^admin\/tickets$/, 'admin/tickets.js'],
  ['POST', /^admin\/tickets$/, 'admin/tickets.js'],
  ['GET', /^admin\/site-settings$/, 'admin/site-settings.js'],
  ['POST', /^admin\/site-settings$/, 'admin/site-settings.js'],
  ['GET', /^admin\/announcements$/, 'admin/announcements.js'],
  ['POST', /^admin\/announcements$/, 'admin/announcements.js'],
  ['GET', /^admin\/offers$/, 'admin/offers.js'],
  ['POST', /^admin\/offers$/, 'admin/offers.js'],
  ['GET', /^admin\/coupons$/, 'admin/coupons.js'],
  ['POST', /^admin\/coupons$/, 'admin/coupons.js'],
  // R20 fix: DELETE/PUT/PATCH on coupons used to fall through to the generic
  // 404. Route them to the handler, which answers a clean 405.
  ['DELETE', /^admin\/coupons$/, 'admin/coupons.js'],
  ['PUT', /^admin\/coupons$/, 'admin/coupons.js'],
  ['PATCH', /^admin\/coupons$/, 'admin/coupons.js'],
  ['GET', /^admin\/creators$/, 'admin/creators.js'],
  ['POST', /^admin\/creators$/, 'admin/creators.js'],
  ['GET', /^admin\/whatsapp$/, 'admin/whatsapp.js'],
  ['GET', /^admin\/audit-log$/, 'admin/tools.js', () => ({ tool: 'audit-log' })],
  ['POST', /^admin\/sweep-run$/, 'admin/tools.js', () => ({ tool: 'sweep-run' })],
  ['GET', /^admin\/export$/, 'admin/tools.js', () => ({ tool: 'export' })],
  ['GET', /^admin\/config$/, 'admin/config.js'],
  ['POST', /^admin\/config$/, 'admin/config.js'],
  ['POST', /^admin\/uploads$/, 'admin/uploads.js'],
  ['GET', /^webhooks\/whatsapp$/, 'webhooks/whatsapp.js'],
  ['POST', /^webhooks\/whatsapp$/, 'webhooks/whatsapp.js'],
  ['POST', /^webhooks\/payment$/, 'webhooks/payment.js'],
  ['GET', /^cron\/sweep$/, 'cron/sweep.js'],
];

async function readRawBody(req) {
  if (req.rawBody != null) return req.rawBody;
  if (req.body !== undefined) return req.body ? JSON.stringify(req.body) : '';
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
}

module.exports = async (req, res) => {
  let joined = '';
  const p = req.query && req.query.path;
  if (Array.isArray(p)) joined = p.join('/');
  else if (typeof p === 'string') joined = p;
  if (!joined && req.url) {
    const m = req.url.match(/\/api\/v2\/(.*?)(\?|$)/);
    if (m) joined = decodeURIComponent(m[1]);
  }
  for (const [method, re, file, extra] of routes) {
    const m = joined.match(re);
    if (m && req.method === method) {
      if (extra) Object.assign(req.query, extra(m));
      delete req.query.path;
      req.rawBody = await readRawBody(req);
      if (req.body === undefined) {
        req.body = {};
        if (req.rawBody) { try { req.body = JSON.parse(req.rawBody); } catch (_) {} }
      }
      if (!req.ip) req.ip = (req.headers && (req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || null;
      return require('../api-handlers/v2/' + file)(req, res);
    }
  }
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'No such API route.' } });
};
// Disable Vercel's automatic body parsing so the raw bytes survive for
// webhook signature verification (B-10).
module.exports.config = { api: { bodyParser: false } };
