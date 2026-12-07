// Regenerate sitemap.xml from the seed catalogue (fix round R6: all 88
// product URLs + category URLs + static pages). Run: node scripts/gen-sitemap.js
const fs = require('fs');
const path = require('path');

const BASE = 'https://aangan-store-v2.vercel.app';
const catalogue = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'db', 'seed', 'catalogue.json'), 'utf8'));
const products = Array.isArray(catalogue) ? catalogue : catalogue.products;

// Complete-edit fix (E3/E5): account/track/cart are private pages — out of the
// sitemap; every URL carries the generation date as lastmod.
const urls = ['/', '/shop', '/finder', '/about', '/help', '/terms', '/privacy', '/shipping', '/returns'];
const cats = [...new Set(products.map(p => p.category_slug || p.category).filter(Boolean))].sort();
for (const c of cats) urls.push('/c/' + c);
for (const p of products) urls.push('/p/' + p.slug);
const today = new Date().toISOString().slice(0, 10);

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${BASE}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(__dirname, '..', 'sitemap.xml'), xml);
console.log(`sitemap.xml: ${urls.length} URLs (${products.length} products, ${cats.length} categories)`);
