# AANGAN — Aim, Goal & Operations

> **Status update 2026-12-10:** see `05_STATUS_2026-12-10.md` — it supersedes status lines below (mega round is now complete but not deployed; payment KYC still pending). Products: `02_PRODUCTS_88.md`. Direction/rules: `03_DIRECTION_BRAND_AND_RULES.md`.

**Read this file first.** It explains what Aangan is trying to achieve, what it sells, how it is built and sold, how it will be operated day to day, and what is still pending. Everything here comes from the project's own source documents (Master Plan, Requirements Master, Rule Book, Project Overview — all in this repo). Nothing is invented.

---

## 1. AIM / GOAL — what Aangan is for

Aangan is a **premium Indian terracotta-pots e-commerce brand** (tagline: *"Apna Aangan, Apni Mitti"*). The aim is to sell terracotta pots online with complete honesty — real products, real photos, real prices, no marketing tricks — and to grow into a trusted, recognisable brand rather than a generic online shop.

**The goal, concretely:**
- Sell the existing catalogue of **88 terracotta pot designs** (511 product images, 8 categories) through one website: https://aangan-store-v2.vercel.app
- Make buying a pot for a specific space (balcony, desk, living room, gift…) easy for a first-time customer — the customer buys *their own home corner*, not just a pot.
- Build a brand customers trust: honest pricing, honest photos, honest policies, and a mascot ("Saathi") that guides rather than decorates.
- Reach a state where the whole operation — orders, updates, support, reports — runs with minimal manual effort, with the founder only doing account connections and approvals.

**Non-negotiable honesty rules (the brand's foundation):**
- MRP = selling price. No fake discounts, no fake reviews/ratings, no fake scarcity, no "bestseller" claims without sales data.
- Only the actual 88 pots in their real photos may ever appear — no AI-invented, stock, or lookalike pots.
- Pot sizes are shown exactly "as printed" in the master catalogue PDF — never assumed or rounded.
- Nothing is claimed live that is not live (payment, WhatsApp automation, analytics — see §5).

---

## 2. WHAT — what we do (Kya karna hai)

**The product:** terracotta pots only.

**The customer receives:** the pot shown in the product photo, in the size printed in the catalogue.

**The customer does NOT receive** (stated wherever a pot is shown):
- No plant
- No soil
- No saucer
- No stand

Plants may appear in photos as styling only, always with the pot-only disclosure. No text or numbers are stamped on pot images, and no internal SKU/model number is ever shown to customers.

**Catalogue structure:**
- 88 designs across 8 categories, organised by **8 fixed spaces**: Living Room, Balcony, Bedroom, Desk, Shelf, Dining, Gifting, Bathroom.
- Each product has a canonical record (name, size as printed, price, images) — the database is the single source of truth; the browser never decides a price.

**Pricing (server-side config, honest):**
- Single pots from **₹450**; tiers ₹450 / ₹500 / ₹525 / ₹600 / ₹750 / ₹900.
- **Set of 3: ₹1,199** (Set of 4 ₹1,599, Set of 5 ₹1,999 in config).
- Shipping from config: local ₹59/pot, India ₹149/pot, with honest free-shipping eligibility shown in cart.
- **Prepaid only — COD is disabled** by founder decision (Jaipur pickup pay-after-inspection is a separate arrangement).
- A ₹699 "saver ladder" exists as a proposal only — **not applied**, pending founder approval.

**Customer-facing features (live):**
- Shop grid (88 designs), 8 collection pages, search, kind/space filters, sort.
- Product detail pages: gallery (pot never cropped), size as printed, pot-only disclosure, related products.
- **Pot Finder** — a guided quiz (space → requirement → preferences → recommendations) matched against real catalogue attributes.
- **Shelf Builder** — compose a shelf of pots on the homepage with live server-priced totals.
- Cart + checkout with server-computed totals and set pricing.
- Accounts: OTP sign-in, order history, **Mitti Points** (loyalty: earn 10/pot max 50/order, 1 pt = ₹1, redeem max 50 on orders ≥ ₹699, 45-day expiry), referral code.
- Order tracking: guest lookup by order number + mobile, or logged-in order list — statuses from real backend state.
- Newsletter ("Mitti letters") with consent + unsubscribe.
- Reviews: verified-purchase only. With 0 orders so far, the section shows an honest empty state.

---

## 3. HOW — how it is built and sold (Kaise karna hai)

### How it is built (stack & system)
- **Storefront:** static HTML/CSS/JS, no framework — "Deep Green Courtyard" design (cream `#FAF1E1`, deep green `#16382A`, terracotta `#B8542F`; Fraunces headings, Inter body; 8pt spacing grid; tap targets ≥44px).
- **API:** Vercel serverless handlers (`api/dispatch.js` → `api-handlers/v2/*`); local dev uses `server.js` with the same handlers.
- **Database:** PostgreSQL on Neon (Singapore). 12 migrations; pricing lives in versioned `business_config` rows — a new price version needs the owner role **and** a recorded founder-decision reference; history is never edited in place.
- **Stock model:** `vendor` mode by default — orders are fulfilled via vendor/manufacturer and never blocked by uncounted physical stock. `counted` mode hard-blocks at zero stock.
- **Cron:** daily sweeper (points expiry, liability auto-pause, pending-order cleanup, referral rewards), fail-closed without `CRON_SECRET`.
- **Security:** security headers + CSP in `vercel.json`; Admin OS fail-closed unless `ADMIN_ENABLED=true`; first admin created once via env vars, then vars removed.
- **Quality system:** Builder ≠ Checker ≠ Rechecker; measured visual gate (360/393/430/1280 widths, overflow 0); backend suite 216/216, unit 24/24; deploys only on founder approval, single deployer, same Vercel project.

### How it is sold (channels & pricing)
- **Primary channel:** the website itself — discovery via Shop-by-Space, Pot Finder, Shelf Builder, search and collections.
- **Sharing/return channels:** WhatsApp share links from the site, newsletter ("Mitti letters"), referral codes, Mitti Points for repeat purchases.
- **Pricing approach:** honest single price (no MRP games), sets priced to reward buying 3–5 pots together, shipping shown before checkout — no surprises at payment.
- **Trust approach:** pot-only disclosure everywhere, size "as printed", broken-in-transit replacement policy published, reviews only from verified purchases.

### How it will grow
- Complete the pending build rounds (cute+motion, mega upgrade: website fixes + Admin V64 + connect-ready code) — built and checker-passed locally, deployed only on founder approval.
- Connect the automation layer (WhatsApp order updates, payment gateway, analytics) — code is being made "connect-ready" so the founder only does the account/KYC step and everything else runs automatically.
- Real-photo shoot is a later founder decision (current photos are catalogue renders, stated honestly on site).
- No loyalty/discount expansion without a margin calculation + founder approval.

---

## 4. OPERATE — how it will run day to day (Kaise operate karenge)

### Order lifecycle (what happens when an order comes in)
1. **Order placed** on the website → order is saved in the database with server-computed totals.
2. **Confirmation:** payment gateway is **not live yet (KYC pending)**, so the current honest model is **manual order confirmation** — the site takes no online payment and says so. Once the gateway is connected, prepaid checkout goes live (webhook processor already exists: captured-only, amount/state gated).
3. **Admin confirms** the order in the Admin panel → Mitti Points settle at confirmation (pending orders reserve points; cancel frees them; refund reverses them).
4. **Packing & dispatch:** fulfilled via vendor/manufacturer in `vendor` stock mode; order status moves through real backend states.
5. **Delivery & tracking:** customer tracks by order number + mobile (guest) or from their account. Statuses always come from real backend state — never invented.
6. **Returns/replacement:** published policy — broken-in-transit replacement first. (See `screenshots/` 14-returns-policy.)

### Customer support
- Support email: **theres@gmail.com** (24/7 positioning). No phone number is published yet (none confirmed).
- Seller / grievance / GSTIN legal details are pending from the founder and are **deliberately not published** until provided — no placeholder legal text on the public site.

### Admin panel — what the owner manages
Admin OS (login-gated, fail-closed): dashboard, orders, products/catalogue, inventory, customers, support tickets, site settings, announcements, offers, coupons. Price changes go through versioned config with a founder-decision reference — never edited in place.

### Who does what
- **Founder (only these):** connect accounts (WhatsApp business number + Meta verification, payment gateway KYC, analytics ID, email service), provide legal details (seller/grievance/GSTIN), approve deploys and major decisions (pricing changes, photo shoot, domain).
- **Muse / agent team (everything else):** build, verify (independent checker), deploy on approval, maintain catalogue data, run audits, prepare connect-ready code so each founder connection immediately works end-to-end.
- **Team system:** 17 departments / 49 roles (Creative Direction, UI/UX, Frontend, Backend, Database, Security, Merchandising, Photography, Image QA, Copy, CRO/Analytics, Retention, QA/User-Test, Guardian with veto, Devil's Advocate, Phone Visual Auditor, Bar Raiser) — see `docs/AANGAN_TEAM_SYSTEM_2026-12-03.md`.

### Connect-ready items — when and how they go live
| Connection (founder step) | What becomes automatic after |
|---|---|
| WhatsApp Business number + Meta verification | Order-status WhatsApp messages, login OTP, internal new-order alerts (sender code being built in mega round; 18 templates exist, pending Meta approval) |
| Payment gateway KYC | Online prepaid checkout live |
| Umami analytics ID (free, cookieless) | Privacy-safe traffic analytics (loader exists, inert until ID set; CSP to be extended) |
| Resend email key + domain | Order confirmation emails |
| Facebook/Instagram/LinkedIn page links | Social links live in footer |

Until each connection is made, the related feature stays **inert and is not claimed live anywhere**.

---

## 5. ROADMAP — live now, pending, next phases

**Live now (verified 2026-12-06):**
- Website on Vercel (commit `57adb51`), Neon database live: 88 products + 511 images + 8 categories, catalog API 200.
- Full storefront: shop, collections, product pages, Pot Finder, Shelf Builder, cart/checkout form, accounts, tracking, policies, admin.
- Tests: backend 216/216, unit 24/24, measured visual gate clean.

**Built locally, pending founder deploy approval:**
- Cute + motion build (premium-cute motion, placement fixes).
- Mega upgrade round: website HIGH/MED fixes (hero dead space, CLS, card presentation), Admin V64 "Courtyard Sidebar", connect-ready code (UTM attribution, WhatsApp sender, OTP honesty fix, opt-in capture, analytics + consent), aesthetics/image-placement pilot (5 scene composites — nothing goes on site without founder approval).

**Pending founder steps (in order):**
1. Deploy approval for the pending build (+ hero direction pick).
2. Payment gateway KYC → online payment live.
3. WhatsApp business number + Meta verification → order updates/OTP live.
4. Legal details (seller/GSTIN/grievance) → published in footer.
5. Business phone number, per-pot cost, custom domain, ₹699 pricing decision, real-photo shoot decision.

**Known honest gaps (from our own audits — see `docs/`):**
- Backend audit 2026-12-06: 11 HIGH / 30 MED / ~45 LOW (incl. `/api/v2/price` CPU-DoS surface, missing pool timeouts, zero catalog cache, SKU leak in product API) — launch-gate HIGHs fixed in the mega round build, pending deploy.
- Frontend audit 2026-12-06: desktop hero dead space 44.5%, CLS 0.54–1.13, card photo-tone checkerboard — fixed in mega round build, pending deploy.
- Real iPhone Safari check still pending (all checks so far are Chromium emulation + measured gates).
- `CRON_SECRET` rotation pending.

---

*Sources: `docs/MASTER_PLAN_2026-12-05.md`, `docs/AANGAN_REQUIREMENTS_MASTER_2026-12-05.md`, `docs/RULE_BOOK.md`, `01_PROJECT_OVERVIEW.md`. If anything here conflicts with those files, the source files win.*
