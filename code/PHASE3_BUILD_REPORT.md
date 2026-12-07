# AANGAN Full-Stack v2 — Phase 3 Build Report (LOCAL ONLY)

Date: 2026-11-14 · Base: `~/workspace/terracotta-pots/vercel-store-v2/` · Live site `aangan-store.vercel.app` was **NOT touched** (no deploy, no reconfiguration, no external accounts, no spending).

Phase 3 closes the two known Phase 1 gaps: **(a)** the storefront pages were copied v1 static pages reading `products.json` + device-local storage; **(b)** Admin was a login skeleton. Both are now real and database-backed.

---

## 1. Storefront wiring — DONE

All pages now read from the v2 DB APIs; `assets/products.json` is **never read at runtime** (it remains only as the seed source).

- **Home / Shop / Category pages** (`index.html`, `shop.html`, `assets/app.js`): catalogue, categories and prices come from `GET /api/v2/catalog`; cards show the API's MRP, availability badge ("Out of stock", no Add button) and only approved images.
- **Product page** (`product.html`): `GET /api/v2/product/:slug` — approved images only with render captions, dimension graphic rebuilt from the printed size (labelled H×D drawn; unlabelled sizes shown as printed), INCLUDED / NOT INCLUDED from the DB, tray warnings (3085/3086/3066), use line, natural-variation line, set-size composition. No supplier model IDs anywhere (same as Phase 1).
- **Cart** (`cart.html`): guest bag stays device-local but is **priced only** via `POST /api/v2/price`; checkout creates a **real DB order** via `POST /api/v2/order` (idempotency key in sessionStorage, rotated after success). Device-local order history is gone as the record. Signed-in customers' bags persist server-side (`/api/v2/cart`, `/api/v2/cart/merge`) and the guest bag merges into the server bag on sign-in.
- **Accounts** (`account.html`): phone + one-time-code sign-in (`/api/v2/auth/request-code`, `/verify`, `/logout`; codes stored SHA-256-hashed, 10-minute expiry, attempt-capped; sessions are hashed tokens). The account page shows the customer's own orders, **Mitti Points balance and ledger** (locked vs available vs next expiry, check-in gate note), **daily check-in button** (2 points/day, +5 streak bonus every 7th day, HARD 50/month cap, 30-day expiry — enforced in `lib/checkin.js`), **referral code + status**, addresses, creator application.
- **Track page** (`track.html`): looks up orders in the DB via `/api/v2/track/:orderNumber?phone=` (three status axes + timeline).
- **Help page**: privacy text updated honestly for server-side accounts.

**Controls actually govern the storefront** (new migration `006_phase3.sql`):
- Publication `draft` / `under_review` / `hidden` → the product does not exist for the storefront (excluded from catalogue, product page 404).
- Availability `out_of_stock` / `temp_unavailable` → renders, but add-to-cart and ordering are refused (server-side, not just UI).
- Image approval: `product_images.officer_status` — only `approved` images render. Seeded product images are the Officer-cleared versions of record (`approved`); **every future image row defaults to `pending_review`** and stays invisible until an admin approves it.
- Seeded state remains the founder's instruction: all 88 Published + In Stock.

## 2. Admin OS — DONE (behind Phase 1 auth; still 403 unless `ADMIN_ENABLED`)

`admin.html` + `assets/admin.js`, backed by `lib/adminOps.js` and `/api/v2/admin/*` handlers. Role matrix enforced server-side on every route (read = all roles incl. `auditor_readonly`; order actions = owner/super_admin/operations/orders, refunds add finance; publication/images = +content; stock/availability = +inventory; pauses = +finance; creators = +marketing; **config versions = owner only**).

- **Dashboard**: today's orders + revenue (paise-exact ₹), pipeline counts, pending QC, low-stock list (vs per-product thresholds), points liability with distance to the Rs 1,000 auto-pause line, paused-offer flags, WhatsApp queue counts.
- **Orders**: filter by the three status axes or search; detail drawer with items, offers ledger, address snapshot, timeline, QC photos + packing evidence, payment/refund state; actions verify payment / submit QC (uploads via `/api/v2/admin/uploads`) / advance / close / refund — the **QC gate (≥3 photos + packing evidence) is enforced in the service layer**, so the UI path cannot skip it.
- **Catalogue & Inventory**: the two-field Publication/Availability + campaign-eligibility controls, per-image approve/pending/reject, money/price fields read-only (prices change only via a new config version), **stock changes only as movement-ledger entries with a compulsory reason** (no silent count edits — the API 400s without a reason), low-stock thresholds, movement history, and a **named-actor change log** visible per product.
- **Customers**: list/search, per-customer orders + points summary.
- **Points & Offers**: ledger view, rolling-5-orders offer monitor, outstanding liability, and the three pause switches (points / seeds / referral) with reason + audit.
- **Creators**: applications → approve/reject; creator list; **commission ledger showing `pending_approval` only — no payout path exists** (6% stays pending final financial approval, Phase 1 rule).
- **WhatsApp**: env-config status (values never shown), the 17 design-pack templates (11 customer + 6 internal, all `pending` until Meta approves), opt-in counts, message-job queue with statuses. Sending stays inert without real credentials.
- **Settings**: business_config version list; creating a version requires a **founder-decision reference** and stores a NEW version (append-only; old versions retained inactive; a stored-config `version` key is stripped so it can never shadow the row version). Price-cache invalidation is immediate.

## 3. Sweepers — DONE

`lib/sweepers.js` + CLI `scripts/sweep.js` (`npm run sweep`, `--apply` to write; **dry-run is the default**, prints a JSON report; safe to put on a schedule/cron later):

- `points-unlock` — purchase points unlock 8 days after delivery.
- `points-expiry` — 45 days after unlock (purchase), 30 days (check-in).
- `checkin-rollover` — monthly cap bookkeeping, audited once per IST month.
- `points-liability` — outstanding liability > Rs 1,000 sets the points-issuance pause (audited; **never auto-resumes** — an admin clears it deliberately).
- `reservation-expiry` — unpaid orders past the config timeout (24 h) release stock via a `released` movement entry; order flagged `on_hold / awaiting_reservation`.
- `whatsapp-freshness` — queued jobs older than the config freshness window (240 min) are marked `dropped` (new enum value, migration `007`), never sent late.

All sweepers are idempotent (verified by tests: run twice = same state).

## 4. Tests — 121/121 PASS on real PostgreSQL 18.6

Suite: `tests/run-tests.js` (Phase 1 sections A–E kept: 69 checks) + new Phase 3 sections F–L (52 checks). Full output: `tests/test-output.txt`. Run locally with embedded-postgres (zonky binaries) as in Phase 1 — **not** SQLite/pg-mem.

New coverage highlights:
- **F — control matrix**: Draft/Hidden vanish (catalogue + 404); Out of Stock renders but ordering is refused (400); temp-unavailable refused; a new pending-review image is invisible, renders after admin approval.
- **G — role gating**: viewer gets 403 on stock, controls and config; non-owner gets 403 on config; stock change without a reason → 400; inventory role's +5 lands as a movement with named actor + reason.
- **H — change log**: every control change written with the named actor.
- **I — QC gate via the Admin API path**: pack blocked with no QC and with only 2 photos (409 `QC_GATE`), succeeds with 3 photos + packing evidence; dispatch blocked without tracking; full journey to Delivered with timeline.
- **J — customers**: code sign-in (wrong code 401), stable referral code, server cart + guest merge, check-in award / same-day refusal / 50-per-month hard cap, check-in points gated until first delivered order (redeemable 0; checkout applies 0).
- **K — sweepers**: dry-run writes nothing; unlock/expiry/reservation-release/WhatsApp-drop all apply correctly **and** are idempotent; liability > Rs 1,000 auto-pauses issuance and a delivered order then earns nothing until an admin clears the pause.
- **L — config versioning**: no founder reference → 400; with reference → v2 active, pricing reports v2, single Jaipur total still **Rs 359** (`LOCKED_CARD`, no Rs 999 threshold); v1 retained inactive; restore creates v3 (append-only).

Phase 1 guarantees re-verified in the same run: B06-corrected DP pricing (6 pots Rs 1,699 + seed; 12 pots Rs 3,398), goods exactly Rs 999 pan-India → shipping Rs 298 charged in full (total Rs 1,297), ROLLING-5 in-transaction enforcement, SET4 cap NULL, COD disabled, webhook HMAC + dedupe, admin 403 when disabled.

Local-test note: the sign-in code is echoed in the API response **only** when `CUSTOMER_CODE_DEV_ECHO=true` (used by the local test suite). Production delivery is the WhatsApp authentication template at activation; never set that variable on a deployed instance.

## 5. Honest limits (unchanged from Phase 1 unless noted)

- v2 is still **local/staging code only** — nothing deployed; the live public site remains the v1 rebuild in `../vercel-store/`.
- Inventory is still seeded at **ZERO** for all 88 products (founder-count gate): the first real counts must enter as named adjustment movements in Admin.
- WhatsApp sending and payment-gateway collection do not exist yet — webhooks are receivers only; order payment is still WhatsApp-coordinated prepaid on the live v1 site.
- Latency from India to Neon's nearest region (Singapore) is still unmeasured — that check is deliberately BEFORE any order cutover (Phase 4), not after.

## 6. Founder go-live checklist (simple words — one step at a time)

Do these in order. Nothing here has been done yet; each step needs the founder personally only where it says so.

1. **Neon account (founder, ~5 minutes).** Sign up at neon.tech (free). Then in Vercel → Marketplace → Neon, connect it to the AANGAN project. Create the database in the **Singapore** region with two branches: `main` and `staging`. Send Muse the connection details through the secure page (never in chat).
2. **Staging deploy (Muse).** Muse deploys v2 to a staging address, runs migrations + seed, and re-runs the full 121-test suite against Neon. Founder only views the staging link.
3. **Speed check (Muse).** Muse measures how fast the staging site answers from India. If it feels slow, we stop and re-decide the database before any real order ever touches v2.
4. **Admin password (founder, one tap).** Founder sets the real admin password on the secure page. Until then Admin stays switched off (403) — by design.
5. **WhatsApp number (founder).** Get one fresh SIM for the shop's WhatsApp Business number (recommended: a new number, not a personal one). Muse then does the Meta onboarding, submits the 17 message templates for approval, and connects the number.
6. **Payment gateway (founder KYC).** Sign up with the gateway (e.g. Razorpay) and complete KYC with business/PAN/bank details — only the founder can do this. Muse then connects it, and we test one real small payment **and one real refund** before launch.
7. **Stock counts (founder + Muse).** Founder counts the physical pots once; Muse enters them in Admin as named stock movements. (3086-D and 3035 stay blocked from selling until physically verified — existing rule.)
8. **Final word (founder).** Only after steps 1–7 pass: founder says "launch", and Muse switches the public site to v2. The P0 shipping question (locked card vs Rs 999) must also be answered before this step — the locked card runs until then.

---
*Prepared by the Phase 3 build. Registers/rule book unchanged by this phase; no locked rule was altered — `SHIPPING_RULE='LOCKED_CARD'`, SET4 cap still NULL, COD still disabled, commission still pending-only with no payout path.*
