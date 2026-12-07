# AANGAN — Full-Stack Phase 1 Build Report (LOCAL ONLY)

**Built:** 2026-11-13 (IST), in `~/workspace/terracotta-pots/vercel-store-v2/` — a copy of the live
storefront source as the starting point. **The live site (aangan-store.vercel.app) and the
`vercel-store/` folder were NOT touched, redeployed, or reconfigured in this phase** (live folder
mtimes predate this work; verified at close). No spending, no external accounts created.

Foundation followed: `FULLSTACK_UPGRADE_ARCHITECTURE_2026-11-13.md` (Neon Postgres decision,
schema §5, locked rules §4, API contracts §8) — not redesigned.

---

## 1. What exists

### Database — 5 SQL migrations (`db/migrations/`, applied in filename order by `db/migrate.js`)
- `001_core_catalogue.sql` — business_config (versioned, one-active partial unique index),
  categories, products (UUID PK + internal SKU server-only + public pid; separate
  publication / availability / image-approval enums; set components JSONB), product_images
  (one-current-per-slot partial unique index), shop_the_look, bundles.
- `002_customers_inventory.sql` — customers, addresses, consent records; inventory
  (`available` is a GENERATED column; CHECK `reserved + damaged <= on_hand`); append-only
  stock_movements; stock_reservations with expiry.
- `003_commerce.sql` — carts/items; orders with THREE independent status axes
  (order / payment / fulfilment enums), idempotency_key UNIQUE, integer-PAISE money with a
  CHECK `total = goods − discount + shipping`; order_items with full price/name snapshots;
  order_status_history; payments; refunds with per-item allocation; shipping_calculations;
  offers_ledger (UNIQUE per order); coupons.
- `004_operations_messaging.sql` — fulfilment_tasks, qc_records, shipments, support_tickets;
  whatsapp_config (secrets NEVER stored — env only), wa_templates, wa_optins, message_jobs
  (full status pipeline), webhook_inbox with `UNIQUE(provider, event_id)` dedupe and separate
  receipt vs processing status.
- `005_admin_retention.sql` — admin_users (bcrypt password_hash, role enum), admin_sessions
  (token stored SHA-256-hashed only), append-only audit_log; points_ledger (append-only) +
  points_balances view; referrals + referral_codes; creators; commission_ledger (rows are born
  `pending_approval` — the 6% commission stays non-payable until founder financial approval;
  there is deliberately NO payout table); campaign_gifts.

### Seed (`db/seed/seed.js`)
- business_config **v1** seeded from `LISTING_SYSTEM/price_config_v1.json`:
  `SHIPPING_RULE = 'LOCKED_CARD'` (flag preserved; the flat-per-order branch exists in code
  behind the flag but is NOT active), **SET-of-4 offer cap = NULL** (founder decision pending —
  the M4_PREP Rs 50 recommendation was NOT written in), seed packet value = NULL (unpriced).
- 88 products joined from `SKU_AND_PRICE_MAP_88.csv` (price/SKU truth) × live `api/_catalog.js`
  (pid, per-set, set-eligibility) × `assets/products.json` (public record incl. 315 current
  images). Tier distribution verified in DB: Rs 300×38, 349×1, 399×24, 499×16, 500×1 (3040),
  599×8. Image approval = `approved` only for the 3 pilot SKUs (AAN-3079, AAN-3090A, AAN-3083A);
  the other 85 are `pending_review`, matching HUMAN_QA_REGISTER.
- **Inventory seeded at ZERO for all 88 SKUs, with NO stock movements — the founder-count gate.**
  Counts may enter only as founder-named `adjustment` movements; nothing was back-filled from
  the supplier bill (deliberate: bill says 100, physical count is 90, per-model split unknown).

### API v2 (`api/v2/` + `lib/`, served locally by `server.js`, a node:http adapter for VM testing;
on Vercel these are plain serverless handlers)
- `GET /api/v2/catalog`, `GET /api/v2/product/:slug` — published products from DB; payloads
  contain NO internal SKU / supplier model ID (test-asserted).
- `POST /api/v2/price` — server-side pricing from the DB catalogue. LOCKED CARD semantics.
  Set-forming uses the **corrected cheapest-combination logic** (B06): DP over
  Set5/Set4/Set3 + Rs 300 add-ons, tie-break more-seeds-then-fewer-lines.
- `POST /api/v2/order` — ONE Postgres transaction: price from DB → offers pipeline (points
  redeem cap → per-order cap → ROLLING-5 prospective allowance, referral-first allocation per
  M4_PREP §2) → stock reservation (conditional UPDATE, clean OUT_OF_STOCK rejection) →
  order + snapshot items + offers_ledger + shipping_calculations + payment row + fulfilment
  task, all-or-nothing. Idempotency key returns the original order on replay.
- `GET /api/v2/track/:orderNumber?phone=` — order number + phone both required; wrong phone
  returns 404 and leaks nothing.
- Order lifecycle service (`lib/orders.js`): verifyPayment (named admin; deducts stock,
  consumes reservations), submitQC, advanceFulfilment (strict sequence; **Packed is blocked
  unless a passed qc_records row with ≥3 photos + packing evidence exists — no override in
  v1**; Shipped requires a tracking reference), closeOrder, refundOrder (full/partial:
  stock returned, earned points voided, redeemed points restored, referrals voided,
  commission reversed; partial refunds reduce the rolling-window G/O via allocation).
- Points lifecycle: purchase points earned LOCKED at delivery, unlock +8 days, expiry +53
  days, 10/pot capped at 50/order; redeem cap = lower of 50 and 10% of goods, min goods
  Rs 699; referral Rs 30 off first bundle ≥ Rs 899, single-level.
- Admin skeleton (`api/v2/admin/`): bcrypt password login, hashed session tokens (12 h),
  role gate, audit_log on login, logout revocation. **Disabled unless `ADMIN_ENABLED=true`;
  there is NO test PIN anywhere.** Accounts are created only by `scripts/create-admin.js`
  (password via env, ≥10 chars) — never seeded with a known password.
- Webhooks (`api/v2/webhooks/`): WhatsApp (Meta hub-challenge verify + HMAC-SHA256 signature
  check on the RAW body) and payment (same pattern). Receipt ≠ processing: every event is
  stored first; bad signature → stored `rejected_bad_signature`, never processed; duplicate
  provider event IDs dedupe; payment captures verify an order ONLY when it exists, the amount
  matches, and the payment axis accepts it — otherwise recorded as failed, never forced.
  Inbound messages never execute sensitive actions. All secrets come from env; none exist in
  code or DB.

## 2. Test results — REAL Postgres, 69/69 PASS

Environment proof: the VM had no usable system Postgres (apt package state inconsistent — no
binaries on disk), so the suite ran against a **real PostgreSQL 18.6 server** from the
`embedded-postgres` package (zonky binaries, real initdb/postgres processes, TCP on
127.0.0.1:54329) — not SQLite, not pg-mem. Full output: `tests/test-output.txt`
(reproduce: start embedded PG → `npm run migrate` → `node db/seed/seed.js` → `npm test`;
the suite expects a freshly seeded DB).

- **Price regression, 32 checks:** corrected eligible-count matrix 1→Rs 300 … 12→Rs 3,398
  with seed packets at 5–9 (1) and 10–12 (2) — all exact. Agreement with the current live
  engine on 1,2,3,4,5,8,9,10; at 6 and 7 the live engine's copy already carries the B06 fix
  (1699/1999) and v2 matches it. Single Jaipur Rs 359, shipped Rs 449; Set of 3 Rs 899 free
  shipping; 3040 pickup Rs 500 / shipped Rs 649; **goods exactly Rs 999 shipped → full
  per-pot shipping charged, total Rs 1,297 (no Rs 999 threshold)**; wrong-PIN rejections
  (Jaipur+Delhi PIN, 5-digit PIN); premium pots never set-form (3×Rs 399 → Rs 1,197;
  3×3040 → Rs 1,500).
- **Catalogue, 3 checks:** 88 products from DB; zero internal SKU/model leakage; product page
  size printed + labelled H/D correct.
- **Order lifecycle, 20 checks:** create → reserve (on_hand 10 / reserved 3 / available 7) →
  offers trim exactly per caps (proposed referral 30 + points 40 + coupon 20 → applied
  30 + 2 + 0 = Rs 32 under the Set-of-3 per-order cap; offers_ledger written in the same
  transaction) → idempotent replay (no double reservation) → out-of-stock rejection persists
  nothing → payment verified by named admin (stock deducted 10→7, reservations consumed) →
  **pack BLOCKED with no QC, BLOCKED with only 2 photos, allowed with passed QC (3 photos +
  packing evidence)** → dispatch blocked without tracking ref → ship → deliver (30 points
  earned locked, 10/pot × 3) → close (rolling window: G=899, O=32, 3.56% ≤ 5%) → track
  (right phone Delivered / wrong phone 404) → full refund (payment refunded, stock back to
  10, earned points voided, redeemed 2 points restored to balance 100, referral voided,
  order leaves the rolling window).
- **Payment webhook, 3 checks:** signed capture verifies the payment; duplicate event
  deduped; bad signature stored rejected and never processed.
- **Admin auth, 7 checks:** wrong password 401; bcrypt login issues a session; login audited;
  overview returns real DB counts; no-session 401; logout revokes; **a second server instance
  without ADMIN_ENABLED returns 403** (disabled-by-default proven).
- **WhatsApp webhook, 4 checks:** hub challenge honoured; wrong verify token 403; signed
  status event stored + processed; duplicate deduped.

**==== RESULT: 69 passed, 0 failed ====**

Bugs found by the tests and fixed during the build (kept honest): enum `LIKE` in the refund
path (Postgres enums need a text cast) and a parameter-type collision in the login audit
insert (same `$1` bound to a UUID column and a TEXT column). Both failed loudly in tests
before being fixed — the suite is the proof, not a claim.

### Known Phase-1 limits (by design, not defects)
- The v2 STOREFRONT PAGES are still the copied v1 static pages; wiring the pages to the v2
  APIs is Phase 3 work (foundation §9). Phase 1 proves the data + API + rules layer.
- Reservation-expiry sweeper, points unlock/expiry sweeper, and the outstanding-liability /
  trailing-margin PAUSE automations are specified in config but run as jobs in a later phase
  (the data structures and state transitions exist; no cron exists yet).
- Admin surface is a skeleton (login + overview counts) — full Admin OS sections are Phase 4.
- No real WhatsApp/payment credentials exist; webhooks are structure-complete and
  secret-gated, inert until env secrets are set.

## 3. What remains for Phase 2 (per foundation §9–§10)

1. **Founder step (only he can): Neon signup + Vercel Marketplace connect** — free tier, no
   card; create the project in **Singapore (aws-ap-southeast-1)** with `main` + `staging`
   branches, and hand Muse the connection (via the secure flow, never in chat).
2. **Staging deploy of vercel-store-v2** to a separate Vercel project/preview with
   `DATABASE_URL` pointed at the Neon *staging* branch; run this same suite against Neon.
3. **India-region latency measurement** (foundation risk flag): Neon has no India region;
   measure Singapore round-trips from the deployed functions BEFORE the Phase-4 order
   cutover. If latency is unacceptable, the fallback decision (Supabase Mumbai with its
   free-tier pause caveat, or another host) is a founder-visible decision at that point.
4. **Backups from day one:** Neon free restore window is only ~6 hours and free projects
   face a 90-day inactivity deletion (from 5 Oct 2026) — set up the keep-alive ping +
   scheduled `pg_dump` export discipline with the staging deploy, not later.
5. Still-open founder decisions that Phase 2+ will need, unchanged by this build:
   P0 shipping word (locked card runs meanwhile), SET4-CAP (NULL in config), WhatsApp
   number(s) for env, admin password via the secure flow at Phase 4.
