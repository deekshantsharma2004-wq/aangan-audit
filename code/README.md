# AANGAN — Terracotta Pots Store (full-stack)

DB-backed storefront for AANGAN terracotta pots: catalogue, pricing, orders,
Mitti Points and an Admin OS — all server-side. The browser never decides a price.

## Stack
- Static storefront (HTML/CSS/JS in repo root + `assets/`) — "Deep Green Courtyard" design.
- API: Vercel-style handlers in `api/v2/` (also runnable locally via `server.js`).
- DB: PostgreSQL (Neon in production). `lib/` holds pricing, orders, points, admin ops.
- Auth: bcrypt password hashes in DB; admin OS off unless `ADMIN_ENABLED=true`.

## Money rules (do not change without a recorded founder decision)
- Prices live in `business_config` (versioned rows). New versions need the owner role
  AND a founder-decision reference; history is never edited in place.
- Current card (provisional, 2026-11-30): base pot Rs 450, Golden Courtyard Rs 500,
  sets Rs 1,199 / 1,599 / 1,999, tiers Rs 525 / 600 / 750 / 900. MRP = selling price.
- Mitti Points: earn 10/pot (max 50/order), 1 pt = Rs 1, redeem max 50 on orders
  >= Rs 699, 45-day expiry. Points settle ONLY when an admin confirms the order;
  pending orders reserve their promised points; cancel frees them; refund reverses.
- Stock mode `vendor` (default): orders are fulfilled via vendor/manufacturer and are
  never blocked by uncounted stock. `counted` mode hard-blocks at zero stock.

## Local run
```
npm install
DATABASE_URL=postgres://... npm run migrate
DATABASE_URL=postgres://... npm run seed
DATABASE_URL=postgres://... npm run serve   # http://127.0.0.1:3000
DATABASE_URL=postgres://... npm test        # needs a migrated+seeded test DB
```
First admin: set `ADMIN_SETUP_*` env vars, then `npm run create-admin`.

## Deploy (Vercel)
1. Create the Neon Postgres database (Singapore region), copy its connection string.
2. In Vercel project settings add env vars from `.env.example` (`DATABASE_URL`,
   `ADMIN_ENABLED=true`, …). Never put the connection string in code or chat.
3. Deploy this repo. Run migrate + seed once against the production DB.
4. Create the first admin, then remove the `ADMIN_SETUP_*` vars.

## Catalogue data
`db/seed/catalogue.json` (88 products, Hindi + English) and
`db/seed/price_config.json` are the seed source of truth. Product photos in
`img/g/` are renders — the site says so honestly; real photos replace them later.
