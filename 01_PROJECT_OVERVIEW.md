# AANGAN — Complete Project Overview (Audit Pack)

> **Status update 2026-12-10:** see `05_STATUS_2026-12-10.md` — it supersedes status lines below (mega round is now complete but not deployed; payment KYC still pending). Products: `02_PRODUCTS_88.md`. Direction/rules: `03_DIRECTION_BRAND_AND_RULES.md`.

**Prepared:** 2026-12-07 · **Purpose:** full-project audit pack for external review (ChatGPT). Everything in this folder describes the CURRENT LIVE state unless clearly marked otherwise.

## 1. What Aangan is

Aangan is a premium Indian terracotta-pots e-commerce brand. It sells **terracotta pots only** — plants, soil, saucers and stands are **not** included, and this is stated wherever a pot is shown.

- **Catalogue:** 88 pot designs, 511 product images, 8 categories.
- **Spaces (8, fixed):** Living Room, Balcony, Bedroom, Desk, Shelf, Dining, Gifting, Bathroom.
- **Prices (from DB config, server-side only):** single pots from ₹450; tiers ₹450 / ₹500 / ₹525 / ₹600 / ₹750 / ₹900; sets of 3 at ₹1,199 (set of 4 ₹1,599, set of 5 ₹1,999 in config).
- **Pricing honesty:** MRP = selling price. No fake discounts, no fake reviews/ratings, no fake scarcity, no "bestseller" claims without sales data.
- **Payment model:** prepaid only; COD is disabled by founder decision. **Payment gateway is NOT live yet (KYC pending)** — orders currently cannot take online payment; the honest interim model is manual order confirmation. Nothing on the site claims payment is live.
- **Mascot:** "Saathi" — a locked 3D clay-render red terracotta pot character (founder-approved 2026-11-30). Character never changes; only existing approved assets are used.
- **Support:** 24/7 positioning, support email theres@gmail.com. No phone number is published (none confirmed yet). Seller / grievance / GSTIN legal details are pending from the founder and are deliberately **not** published until provided — no placeholder legal text on the public site.

## 2. Live state (exact)

- **Live URL:** https://aangan-store-v2.vercel.app
- **Live deployment:** `dpl_HKQ3UMCugNhRYN3eCq4ijk7B9iVH` (READY, deployed 2026-12-06 ~19:40 IST)
- **Live code commit:** `57adb51` — "visual premium round" lineage (error/empty-state premium system, mascot black-box video fix, hero presentation). The code in `03_CODE.zip` is exactly this commit (`git archive`).
- **Database:** Neon Postgres (Singapore ap-southeast-1, project `aangan-store`) — 12/12 migrations applied, 88 products + 511 images + 8 categories seeded, live catalog verified HTTP 200 with 88 products. Vercel Production env vars set: `DATABASE_URL` (pooled), `ADMIN_ENABLED=true`, `CRON_SECRET` (rotation pending).
- **Screenshots in this pack** were rendered locally from the exact live commit `57adb51` with a freshly migrated + seeded local Postgres (same seed data as production), because the sandbox browser could not reach the production URL through its egress proxy. Code and data are identical to production; only the host differs. This is stated so the reviewer does not mistake them for production captures.

## 3. What is NOT live (honest)

- **Cute + motion build** (local commits `8b1e637`, `f82f58d`, `a80df02`): premium-cute motion system + placement/alignment fixes, tests 24/24 unit + 216/216 backend. **Local only — deploy pending founder approval.**
- **Mega upgrade round** (running locally in parallel as of 2026-12-06 night): website upgrade fixes, Admin V64 "Courtyard Sidebar" build, connect-ready integrations code (UTM attribution, WhatsApp sender, analytics/consent), aesthetics/image-placement pilot. **Not deployed; founder approval required before deploy.**
- **Payment gateway:** KYC pending (founder step). Webhook processor code exists (captured-only, amount/state gated) but checkout cannot take payment yet.
- **WhatsApp automation:** tables, HMAC webhook, inbox/dedupe, 18 message templates (all `pending` approval), queue + sweeper exist. **The sender code does not exist yet** — nothing sends until it is built and the business number + Meta verification are connected. The site does not claim otherwise.
- **Analytics:** loaders are inert until IDs are configured (Umami planned, cookieless). CSP currently blocks third-party scripts — to be extended when analytics is enabled.
- **Product photos** in `img/g/` are catalogue renders; the site states this honestly. Real-photo shoot is a later founder decision.
- **Admin creation:** first admin is created once via `npm run create-admin` with `ADMIN_SETUP_*` env vars, then those vars are removed. Admin OS is fail-closed unless `ADMIN_ENABLED=true`.

## 4. Tech architecture

- **Storefront:** static HTML/CSS/JS (no framework) — "Deep Green Courtyard" design. Pages: home, shop, collection (`/c/:cat`), product (`/p/:slug`), Pot Finder, cart + checkout (same page flow), account, order tracking, about, help, shipping, returns, terms, privacy, 404, admin.
- **API:** Vercel serverless handlers — `api/dispatch.js` routes `/api/v2/*` to `api-handlers/v2/*`. Local dev uses `server.js` (node:http adapter, same handlers).
- **DB:** PostgreSQL. `lib/` holds pricing, orders, points, admin ops. **The browser never decides a price** — all totals are computed server-side from versioned `business_config` rows.
- **Pricing config:** versioned rows in DB; a new version needs the owner role AND a recorded founder-decision reference; history is never edited in place.
- **Mitti Points (loyalty):** earn 10/pot (max 50/order), 1 pt = ₹1, redeem max 50 on orders ≥ ₹699, 45-day expiry. Points settle only when an admin confirms the order; pending orders reserve points; cancel frees them; refund reverses.
- **Stock mode `vendor` (default):** orders are fulfilled via vendor/manufacturer and are never blocked by uncounted physical stock. `counted` mode hard-blocks at zero stock.
- **Cron:** daily sweeper (`/api/v2/cron/sweep`, 03:30 UTC) — points expiry, liability auto-pause, pending-order cleanup, referral rewards. Fail-closed without `CRON_SECRET`.
- **Security headers** (vercel.json): X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, CSP `default-src 'self'` etc.
- **Design system:** tokens in `assets/styles.css` `:root` + documented in `DESIGN_TOKENS.md` — cream `#FAF1E1`, deep green `#16382A`, terracotta `#B8542F`, gold hairlines only; Fraunces headings, Inter body; 8pt spacing grid; radius 24/32; tap targets ≥44px; input font 16px (no iOS zoom).

## 5. Features (live)

- Full catalogue browsing: shop grid, 8 collection pages, search, kind/space filters, sort.
- Product detail: gallery (contain, pot never cropped), size shown "as printed" from the master catalogue PDF, pot-only disclosure, related products.
- Pot Finder: guided quiz (space → requirement → preferences → recommendations) matched against real catalogue attributes.
- Shelf Builder: homepage section to compose a shelf of pots with live totals (server-priced).
- Cart + checkout form with server-computed totals, set pricing, shipping rules (local ₹59 / India ₹149 from config), free-shipping eligibility shown honestly.
- Customer accounts: OTP sign-in (WhatsApp/email code path is env-gated and inert until connected — see §3), order history, Mitti Points balance/history, referral code.
- Order tracking: guest lookup by order number + mobile, and logged-in order list; statuses come from real backend state.
- Admin OS (gated): dashboard, orders, products, inventory, customers, tickets, site settings, announcements, offers, coupons.
- Newsletter ("Mitti letters") with consent + unsubscribe.
- Reviews: verified-purchase only; currently 0 orders, so the section shows an honest empty state — no invented reviews.

## 6. Rules that govern the project (non-negotiable)

1. **Only the actual 88 pots in their real photos** may appear in any creation, generation, mockup or edit. No AI-invented, stock, or lookalike pot — ever. Compositing is allowed only as: exact real-photo cutout (unchanged) on a generated background, pilot-first (5 products), founder approval before site use.
2. **Sizes only from the master catalogue PDF** (`size_printed`). Sizes with unverified direction never get assumed heights. Wrong size = misleading = legal risk.
3. **No fake anything:** no fake discount/MRP/review/rating/stock/countdown/urgency/bestseller. "Most Popular" banned without sales data.
4. **Pot-only disclosure** wherever a pot is shown (plants allowed as styling only with disclosure). No text/numbers stamped on pot images. No SKU/model number shown to customers.
5. **Saathi mascot locked** — character, proportions, colours never change; existing assets only.
6. **Site is English-only** on the customer surface. Brand tagline: "Apna Aangan, Apni Mitti".
7. **COD disabled, prepaid-only** (founder-locked). Jaipur pickup pay-after-inspection is separate.
8. **No loyalty/referral/discount launch** without margin calculation + founder approval.
9. **Deploy only on the existing Vercel project, only on founder approval, single deployer.**
10. **Builder ≠ Checker ≠ Rechecker** — nothing is called "done" without independent verification + QA checklist + measured visual gate (360/393/430 phone widths, Safari fold, tap ≥44, overflow 0).
11. **Shadow grounding:** every pot image sits on a surface with a soft contact shadow — never a pasted-cutout look.
12. **Video-alpha rule:** any video asset is ffprobe-verified for alpha before use (a baked-black-background video once shipped and was removed).
13. **WhatsApp: official Meta Cloud API only.** The founder's personal number is never used for customer automation.
14. **Founder's personal name/address never appears on business surfaces.** Credentials are never shared in chat; Secure Vault route only.

## 7. Mistakes found and fixed (evidence of the QA system)

- Mascot "black box": `march.webm`/`wave.webm` were VP9 with pure-black background baked in (no alpha) — removed; motion is now CSS on transparent assets. → permanent video-alpha rule.
- Shop error card rendered half-width inside the 2-col grid → new premium `.state-card` system across all error/empty states.
- Order tracking said "Your order is at the undefined" for delivered orders → stage clamp fix.
- Set-of-3 composite shipped with wrong relative pot sizes (assumed heights) → locked fix: no image reaches the founder without (1) PDF size match, (2) independent checker, (3) own-eyes check.
- Backend audit (2026-12-06) found 11 HIGH / 30 MED / ~45 LOW — incl. `/api/v2/price` CPU-DoS surface, missing pool timeouts, zero catalog cache, internal SKU leak in product API. Launch-gate HIGHs are being fixed in the running mega round.
- Frontend audit (2026-12-06) found desktop hero dead space (44.5% empty), CLS 0.54–1.13, card photo-tone checkerboard — being fixed in the running mega round.

## 8. Team & skills

Work is done by a specialist agent team (17 departments, 49 roles — see `AANGAN_TEAM_SYSTEM_2026-12-03.md` in the docs zip): Creative Direction, UI/UX, Frontend Engineering, Backend/API, Database, Security, E-commerce Merchandising, Photography/Compositing, Image QA, Copy, CRO/Analytics, Retention, QA/User-Test, Guardian (independent veto), Devil's Advocate (fix-power), Phone Visual Auditor, Bar Raiser.

Project skills (in `~/workspace/custom-skills/`): `aangan_consumer_psychology`, `aangan_cro_analytics`, `aangan_dam_asset_management`, `aangan_ecommerce_listing`, `aangan_image_qa`, `aangan_image_seo`, `aangan_merchandising_pricing`, `aangan_photo_compositing`, `aangan_retention_lifecycle`, `aangan_sales_copy`, `aangan_ux_research`, `aangan_visual_merchandising`, plus general: `frontend_craft`, `design_taste_frontend`, `website_design_craft`, `web_quality_audit`, `website_quality_gate_all_departments`, `animation_craft`, `ecommerce_uiux`.

## 9. Tests & verification status

- Backend test suite: **216/216 PASS** (fresh DB migrate+seed), unit: **24/24 PASS** — as of the 2026-12-06 rounds.
- Measured visual gate: 15 pages × 4 sizes (360/393/430/1280) — overflow 0, tap targets ≥44, broken images 0 (visual premium round).
- Live verification 2026-12-06: home 200, shop 200, catalog 200 with 88 products, one-time setup route 404 (deleted after use).

## 10. How to run locally (from the code zip)

```
npm install
# 1. Create a local Postgres database, then set your own connection string:
export DATABASE_URL="postgres://USER:PASSWORD@HOST:5432/DATABASE"
# 2. Apply schema (12 migrations in db/migrations/):
npm run migrate
# 3. Seed the catalogue (88 products, 511 images, 8 categories):
npm run seed
# 4. Start the server (default port 4173, override with PORT):
npm run serve
# 5. Run the test suites:
npm test            # backend suite (216 checks)
npm run test:unit   # unit suite (pricing + frontend-pure)
```
First admin: set `ADMIN_SETUP_*` env vars, then `npm run create-admin`, then remove those vars. Production env vars are listed (names only) in `.env.example` — **no real secret values exist anywhere in this pack** (secret-scanned before upload).

## 11. Pack contents

- `01_PROJECT_OVERVIEW.md` — this file.
- `02_SCREENSHOTS_ALL.zip` — every page, phone (393px) + laptop (1280px), labelled, with `CAPTIONS.md` explaining each screen.
- `03_CODE.zip` — exact live code (commit `57adb51`), secrets removed (none were present; `.env.example` contains empty placeholders only).
- `04_CHATGPT_AUDIT_PROMPT.md` — ready-to-paste audit prompt.
- `05_DOCS.zip` — key project documents (Master Plan, Requirements Master, Rule Book, Design Tokens, Team System, audit reports).
