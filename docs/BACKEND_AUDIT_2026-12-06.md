# Aangan Backend Audit — 2026-12-06 (LIST FIRST, fix founder haan ke baad)

**Founder order:** 2026-12-06 19:29 IST — "backend pe bhi team laga do, inhi rules ke saath. Neon connect wala backend work chalta rehne do."
**Repo:** `~/workspace/terracotta-pots/aangan-store/` HEAD `f82f58d` (live = `278947b`). **Method:** 6 AI expert-roles ne read-only audit kiya — API, Database, Security, Orders/Payments, Performance/Reliability, Devil's Advocate. Live Neon DB par koi test nahi hua. Koi code change/deploy nahi. Unit tests 24/24 PASS (2 experts ne khud chalaye). Backend suite 216/216 is round me dobara nahi chala (local PG setup audit scope se bahar rakha gaya; pichle rounds me fresh-DB par verified hai).

**Overall verdict: PASS-WITH-FIXES.** Backend ki neev mazboot hai — server-side repricing, parameterized SQL, transactions/idempotency, hashed sessions, fail-closed admin gate, honest payment states, COD-off. Launch se pehle band karne wale HIGH items neeche hain. **Devil's Advocate ke findings [DA] mark hain — uske H1–H3 fix hue bina backend "done" nahi (AGENTS.md fix-power rule 2026-12-06).**

---

## 🔴 HIGH — launch se pehle fix lazmi

**H-1. [DA] `/api/v2/price` CPU DoS — 20 second CPU, bina rate-limit**
50 lines × qty 99 bhejo → pricing ka triple-loop ~4950 units par chalta hai; `totalUnits > 200` check uske baad hai. Local par measured: **20.3s CPU** phir reject. Vercel 10s timeout par function marega; repeat = compute bill/DoS. (`lib/pricing.js`, `api-handlers/v2/price.js`)
**Fix:** totalUnits check plan se pehle; expansion se pehle hard-cap; price par rateLimit.

**H-2. [DA] `setup-once` route abhi zinda hai — setup ke baad permanent backdoor surface**
Verified: Bearer CRON_SECRET gated, fail-closed, seed orders-exist par refuse — **abhi zaroori hai, hatana nahi hai**. Risk setup ke baad: wahi secret (cron ke saath shared) se `seed-config` founder ke naye prices ko v1 par revert kar sakta hai (setup-once me active-version guard nahi, sirf orders>0 check); `seed-products` arbitrary products `published` daal sakta hai. (`api-handlers/v2/setup-once.js`, `api/dispatch.js`, `lib/migrations-embed.js`)
**Fix:** Neon setup success hote hi handler + dono routes + `lib/migrations-embed.js` DELETE (plan code header + commit `278947b` me likha hai). Tab tak: seed-config me version-guard, rate-limit, `timingSafeEqual`. Setup ke baad CRON_SECRET rotate.
**✅ RESOLVED (audit ke dauraan, checker-verified):** repo HEAD ab `a80df02` hai — main chat ne Neon setup ke baad setup-once delete kar diya. CRON_SECRET rotate ab bhi baki hai (setup me use hua tha).

**H-3. [DA] `AANGAN_STOCK_MODE` env typo = poori shop band**
Env me `countd`/`Vendor`/space-wali value → counted mode → inventory zero → har order OUT_OF_STOCK, kahin error nahi dikhega. (`lib/config.js`, `lib/orders.js`)
**Fix:** value sirf `{vendor, counted}` accept; galat value par loud error + vendor default.

**H-4. DB pool par timeout hi nahi + `'error'` listener nahi — slow DB = hang, connection drop = crash**
`lib/db.js` Pool sirf `{connectionString, max:5}`. No `connectionTimeoutMillis`, no `statement_timeout`, no `pool.on('error')` (idle client error = Node process crash = HTML 500). (Perf H1+H2)
**Fix:** `connectionTimeoutMillis: 4000`, `statement_timeout=5000`, `idleTimeoutMillis: 30000`, `pool.on('error', log)`. ~6 lines, launch-gate.

**H-5. Catalog API: zero HTTP cache, har hit par 5 sequential DB queries + poora catalogue (~170–250KB)**
`api-handlers/v2/catalog.js` + `lib/http.js send()` koi Cache-Control nahi; products/images par LIMIT nahi; announcements har baar DB hit. Search `ILIKE '%…%'` seq-scan. **100x traffic par ye sabse pehle melt hoga.** (Perf H3, API H-2)
**Fix:** `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`; independent queries `Promise.all`; announcements 60s TTL; search ke liye `pg_trgm` GIN.

**H-6. Serverless pool × Neon connection limit — pooled endpoint code se enforce nahi**
Har Vercel instance apna Pool(max 5); 20 instances = 100 connections. `DATABASE_URL` pooled hai ya direct — **UNVERIFIED** (env founder/Vercel ke paas hai). Direct endpoint + traffic spike = "too many connections" 500s. Vercel function region pin nahi (`vercel.json` me `regions` key nahi) — default US region = har query cross-Pacific RTT × 5 sequential queries. (Perf H4)
**Fix:** pooled connection string confirm (launch-gate), serverless `max: 1–3`, region `sin1` pin.

**H-7. Koi body-size limit nahi — oversized payload poora memory me buffer hota hai**
`api/dispatch.js:81-87`, `server.js:84-85` unbounded `Buffer.concat`. Local test: **12MB JSON accept + process** hua, 413 kabhi nahi. Webhooks bina signature ke bhi raw body `webhook_inbox` me store karte hain (storage DoS). Uploads ka 8MB check buffer+parse ke baad lagta hai. (API H-1, Perf M8, Security L-2, [DA] M6)
**Fix:** streaming cap (1MB normal, uploads route alag ~3MB — Vercel platform limit 4.5MB hai, code ka 6MB promise waise bhi nahi chalega), webhook body cap ~64KB, 413 response.

**H-8. Public mehenga endpoints par rate-limit nahi**
`/api/v2/price`, `/api/v2/catalog?q=`, `/api/v2/auth/verify` (per-IP), `/api/v2/img`, `/api/v2/product` — kisi par `rateLimit` nahi. Scripted flood = Neon compute bill + pool saturation = asli customer ke order bhi fail. (API H-2, Security M-4, [DA] H1/M7)
**Fix:** existing pattern copy — price ~120/hr/IP, catalog search ~120/hr/IP, verify ~60/hr/IP + per-phone.

**H-9. [DB] Saare FKs `NO ACTION` — customer erasure / product delete hard-fail hoga**
43 FKs, `ON DELETE` kahin nahi. DPDP erasure request (delete my data) execute hi nahi ho payega; discontinued product delete nahi hoga, sirf hide. (DB H-1)
**Fix:** per-FK policy migration — `orders.customer_id` SET NULL (snapshots pehle se hain), ledgers RESTRICT + anonymisation, `cart_items`/`customer_sessions` CASCADE. Erasure runbook: anonymise, orders delete nahi.

**H-10. [DB] Seed re-run silently purana size/category rakhta hai (incomplete `ON CONFLICT` update)**
`db/seed/seed.js` + `setup-once.js:seedProducts` ka update list `size_printed, size_height_cm, size_dia_cm, category_id, per_set, set_components, slug, publication_status` etc. cover nahi karta. Founder size correct karke re-seed kare → DB me purana size, koi error nahi. Storefront galat size dikhayega — Set-of-3 incident wali class. (DB H-2)
**Fix:** missing columns update list me (dono files / shared function) + post-seed verify (count + size/price checksum vs JSON) jo fail loudly kare.

**H-11. [DB] PDF price source stale hai — founder confirm chahiye (HIGH-EXPLAINED)**
PDF (2026-10-30) par purana card: Singles ₹300, Set-of-3 ₹899. `price_config.json` + `catalogue.json` par naya card (founder order 2026-11-30): ₹450 single, Set-of-3 ₹1,199. Catalogue naye card par hai — **seed error nahi hai**. Sizes PDF se **21/21 MATCH** (PDF sirf 21/88 products cover karta hai; baaki 67 ka PDF source hi nahi). Risk: koi agent PDF se price "correct" karke ₹450→₹300 kar dega. (DB §1, H-3)
**Founder decision (ek line):** ₹450 card hi truth hai, PDF ₹300 card superseded — confirm karo; phir PDF price page retire/regenerate hoga. Tab tak PDF = size-truth only.

---

## 🟠 MEDIUM — pehle real order / launch ke turant baad band karo

**M-1. [DA] Production me admin banane ka raasta hi nahi (launch blocker)**
`scripts/create-admin.js` ko local DATABASE_URL chahiye (jo jaan-boojhkar browser/Vercel se bahar nahi aata); setup-once me create-admin action nahi. Admin nahi = pehla order confirm/vendor-tick impossible.
**Fix:** setup-once me one-time create-admin action (usi secret se, setup ke baad delete) ya founder ke liye documented secure step pehle tay karo.

**M-2. [DA] setup-once Vercel par MODULE_NOT_FOUND ka risk**
`vercel.json` includeFiles me `db/seed/price_config.json` nahi; handler dynamic `require()` se aata hai (nft trace miss kar sakta hai). Local verified hai, Vercel par nahi — setup wale din 500 aa sakta hai.
**Fix:** includeFiles me `db/seed/price_config.json` add; setup se pehle `counts` action test karo.
**✅ MOOT:** setup-once `a80df02` me delete ho chuka hai (checker-verified).

**M-3. Duplicate pid rows → paid add-on `order_items` se gayab (latent)**
`lib/orders.js` placeOrder: `memberCounts` global hai par har entry par subtract hota hai. Same pid split entries me partially set-member + partially add-on ho to add-on row insert hi nahi hoti. Probe: 96 mismatch cases (goods ₹1,299, items sum ₹1,199). Aaj unreachable (saare 38 eligible ₹450 uniform) — per-pot price edit live hai, jis din kisi eligible pot ki price badli, bug reachable. (Orders MED-1, [DA] M1)
**Fix:** entry par items fold karo (pid-wise qty sum) + tx ke andar assertion `SUM(order_items) = goods_paise`. Gateway se pehle lazmi.

**M-4. Idempotency key optional + payload-binding nahi → duplicate order / galat order confirm**
Key na mile to server har baar naya UUID (retry = naya order). Frontend key `sessionStorage` per-tab hai — do tabs = 2 orders. Same key + alag items/address/coupon → purana order silently return (frontend sig me address/offers nahi). Key type/length validate nahi. Success par phone rate-limit reset ho jata hai. (Orders MED-2, API M-7/M-8)
**Fix:** key mandatory (missing = 400), length ≤128 validate, payload fingerprint compare (mismatch = 409), frontend sig me address+offers, server-side dedupe window (same phone + items-hash + total, recent pending order return).

**M-5. [DA] Refund `itemAllocation` unvalidated → ek galat refund saare future checkouts 500**
Admin body se `goods_reduction_paise = "abc"` gaya to `rollingWindow` ka `::bigint` cast har placeOrder par phatega. Ek admin galti = shop-wide order band jab tak DB row haath se fix na ho. (Orders LOW-5, [DA] M3)
**Fix:** client allocation ignore (server-derived proportional) ya numeric validate + 0..goods clamp.

**M-6. Config numbers par upper bound nahi — owner typo = store-wide galat charge**
`createConfigVersion`: shipping 149→14900, Set5 price 1999→100, caps 50→50000, earn_per_pot 10→1000 — sab save ho jayega. Bundle price fractional (`1199.99`) bhi ja sakta hai → float → BIGINT rounding/500. (Orders LOW-4, [DA] M4)
**Fix:** sane ranges (shipping ≤500, caps ≤500, earn_per_pot ≤100, expire_days ≤365, set price ≥ single price, integer-only).

**M-7. [DA] Referral "first order" double-dip**
Prior-check sirf closed/paid dekhta hai. Naya customer do pending orders ek saath daale → dono par ₹30 referral discount.
**Fix:** referrals table me referee ka existing `discount_applied` bhi check karo.

**M-8. OTP verify: IP rate-limit nahi + attempt-cap parallel guesses me kamzor**
Verify par koi limit nahi; attempt check SELECT-then-increment — 20 parallel guesses sab attempts=4 padh kar evaluate ho jate hain. Consume atomic hai (ek hi session banta hai — achha). (Security M-4/L-3, API L-12, [DA] M7)
**Fix:** compare se pehle atomic `UPDATE attempts=attempts+1 WHERE attempts<5 RETURNING`; verify par per-phone/IP rateLimit; OTP hash HMAC-SHA256 with server secret (abhi unsalted SHA-256).

**M-9. CSV export: har admin role (auditor_readonly bhi) saare customer phones nikaal sakta hai + formula injection**
`exportCsv` me `deny()` nahi, export ka audit-log entry bhi nahi. Customer name `=HYPERLINK(...)` se shuru ho to owner ke Excel me formula chalega. Read endpoints (dashboard/orders/customers) par bhi handler-level role check nahi. (Security M-5/L-7, API M-11, [DA] M8)
**Fix:** export owner/finance-only + audit row; `= + - @` se shuru cells ko `'` prefix; read endpoints par role allowlist.

**M-10. CSP `'unsafe-inline'` + customer session `localStorage` me 30 din**
Inline `onclick=` handlers ki wajah se CSP loose hai; ek missed `esc()` = script execution = 30-day customer session theft (orders, addresses, points). Admin token behtar hai (sessionStorage, 12h). (Security M-1/M-2)
**Fix:** medium-term — handlers `addEventListener` par, phir `'unsafe-inline'` hatao (ya nonces); tab tak customer token ~7 din + sliding renewal, phone-code re-issue par revoke-all.

**M-11. Method-mismatch par 405 ki jagah 404; malformed JSON chup-chaap `{}`; null/garbage item → 500**
Dispatch sirf exact method+path match karta hai (handlers ke 46 `405` dead code, `Allow` header nahi). Parse fail → misleading 400 "order number daalo" (INVALID_JSON nahi, Content-Type check nahi). `items:[null]` → TypeError → 500. (API M-1/M-2/M-3, [DA] LOW-2)
**Fix:** dispatch me path-match/method-mismatch → 405 + `Allow`; parse fail → 400 INVALID_JSON; items guard → VALIDATION 400.

**M-12. UUID/enum params validate nahi → PG error → 500 (400 hona chahiye)**
`admin/orders?id=`, `order-action`, `tickets`, `creators` etc. raw string DB ko jati hai; invalid UUID/enum → SQLSTATE 22P02 → 500 (leak nahi hota, status galat hai). `updateCoupon` me UUID regex pattern maujud hai — baaki jagah missing. (API M-4, [DA] LOW-15)
**Fix:** shared `uuidOr400()` + enum allowlists.

**M-13. `POST /api/v2/cart` garbage `items` par cart silently CLEAR kar deta hai; `cart/merge` idempotent nahi**
`POST /cart {}` = bag wipe, 200 empty, koi error nahi. Merge retry par qty double (99 tak). (API M-5/M-6)
**Fix:** `items` array na ho → 400; merge token/idempotency key.

**M-14. Webhooks: rate-limit nahi, bad-signature bhi 200 + inbox store; secret misconfigured ho to legit event bhi "rejected" 200**
Inbox-first design sahi hai, par unauthenticated flood = unbounded `webhook_inbox` growth. Secret galat ho to gateway retry nahi karega (200 mil gaya) → payment event sirf inbox me pada rahega. (API M-9, [DA] M6)
**Fix:** per-IP limit + body cap (H-7) + bad-sig par sirf hash/metadata store + alert/metric; sweeper replay sirf valid-signature rows process kare (verify baki).

**M-15. Pagination adhoori — kai lists unbounded ya silently truncated**
`listProducts`, `listCreators`, `listCoupons`, `catalog` unbounded; `account` orders hard LIMIT 50 (purane orders unreachable, offset nahi); `exportCsv` LIMIT 5000 **silently truncate** (5001st order gayab, warning nahi — "complete backup" samajhna galat hoga). (API M-12, Perf L3)
**Fix:** sab lists par limit/offset (cap 200); export me date-range/cursor ya truncation warning header.

**M-16. Dispatch me top-level try/catch nahi; single dispatcher = single point of failure**
Handler require/invoke ya stream error → Vercel HTML 500 (JSON contract tootega). 48 handlers ek function me, bada bundle, cold start heavy. Cron sweep bhi isi function me — data badha to duration exceed, partial sweep. (API M-13, Perf M1)
**Fix:** dispatch wrap → JSON 500; `maxDuration` set; cron alag function me (baad me).

**M-17. Sweeper partial-failure: ek sweeper phata to baaki sab band; cron din me ek baar**
`runAll` sequential bina per-sweeper try/catch. Fail par alert nahi (sirf dashboard `last_sweep_at` staleness se pata chalega). Points unlock/expiry/reservation-expiry 24h tak delay. ([DA] M12, Perf M6)
**Fix:** per-sweeper isolation + errors collect/report + cron-stale alert.

**M-18. Hot columns par DB indexes missing (sirf 9 total)**
Missing: `orders(customer_id, created_at)`, `orders(status_*)`, `payments/refunds/qc/shipments(order_id)`, `points_ledger(customer_id, status, expires_at)`, `audit_log(entity, entity_id, created_at)`, `message_jobs(status)`, `products(category_id)`, etc. `outstandingLiability()` poore ledger par SUM har dashboard/sweep me. Abhi negligible (0 orders); 100x par dashboard + sweepers seq-scan. (Perf M4, DB M-1)
**Fix:** ek additive migration, partial indexes status queues par. Pehle 1,000 orders se pehle.

**M-19. `placeOrder` me N+1 (transaction ke andar) + price endpoint har call par poori products table**
Har cart item ke liye alag SELECT jabki `loadCatalog()` sab la chuka hai; per-item INSERTs; 50-item cart = 50+ sequential queries, customer row `FOR UPDATE` lock. `price.js` har cart-change par 4 queries (poori products table, drafts samet). (Perf M2/M3)
**Fix:** ek `ANY($1)` query + multi-row INSERT; catalog map 60s TTL cache (config wala pattern maujud hai).

**M-20. Admin dashboard = 15 sequential queries, Promise.all nahi**
`lib/adminOps.js:48–93` — Neon RTT × 15 = dashboard seconds me khulega. `orderDetail`/`account` me Promise.all pattern maujud hai. (Perf M5)
**Fix:** Promise.all lagao.

**M-21. Observability bahut patli — errors dikhte hi nahi**
Poore backend me sirf 2 `console.error`. No structured logging, no request ID, no error tracker, health endpoint hai par uptime monitor nahi. Silent catches: webhook processing `.catch(()=>{})`, `pendingOrderExpiry` per-order `catch(_){}`. Founder ko kabhi pata nahi chalega kuch fail ho raha hai. (Perf M7)
**Fix:** structured log (route+error), free error tracker ya log drain, `/api/v2/health` par uptime monitor, cron-stale alert.

**M-22. [DB] Migrations 001–005 + 012 self-idempotent nahi; rollback path nahi**
Bare `CREATE TABLE/TYPE/INDEX` (no IF NOT EXISTS); 008 ka RENAME re-run par fail. Safety sirf `schema_migrations` + per-file tx se hai (wo part achha hai). Bad migration in prod = restore-from-backup only.
**Fix:** forward-only rakho; "rollback = Neon branch restore" runbook document karo; fresh-DB migrate+seed CI gate rakho.

**M-23. [DB] `customers.phone` nullable + UNIQUE → duplicate customers possible**
Postgres multiple NULLs allow karta hai; `ON CONFLICT (phone)` NULL par kabhi conflict nahi karta. Future email-only signup = unlimited duplicates, points fragment. `customers.email` par unique/format check nahi.
**Fix:** phone format CHECK + app rule "bina phone customer row nahi"; email par partial unique.

**M-24. [DB] Coupons allow meaningless rows; `payments.provider_txn_ref` unique nahi**
Coupon: dono discounts NULL, percent >100, inverted window, over-cap — sab DB-allowed (app-only enforcement). Payments: gateway live hone par webhook replay bina DB wall = double-credit.
**Fix:** coupon CHECKs (ek discount lazmi, percent ≤100, starts<ends, used≤cap); `UNIQUE(provider, provider_txn_ref) WHERE NOT NULL` — gateway launch se pehle lazmi.

**M-25. [DB] JSONB shape app-only (`spaces`, `set_components`, `business_config.config`)**
DB `"banana"` spaces ya 0/5 components ya malformed config accept kar lega; direct DB/seed write app filters bypass karta hai. Bad config version = store-wide pricing break.
**Fix:** `CHECK (jsonb_typeof(spaces)='array')`, `CHECK (NOT per_set OR jsonb_array_length(set_components)=2)`, config publish par schema check.

**M-26. [DA] Cart race — `carts.customer_id` par UNIQUE nahi, row lock nahi**
Do concurrent first-carts = do cart rows (ek orphan); concurrent setCart DELETE/INSERT interleave. (`lib/cart.js`, migration 003)
**Fix:** UNIQUE(customer_id) + cart row FOR UPDATE.

**M-27. [DA] Refund se restore hue points kabhi expire nahi hote**
`void_refund` positive lots `expires_at=NULL` — 45-din wale points refund ke baad immortal. Chhota par permanent liability leak.
**Fix:** restore rows par expiry (original ya now+expire_days).

**M-28. [DA] QC evidence photos public URL par**
`img.js` saare `admin_uploads` bina auth serve karta hai — product photos ke saath QC packing-evidence bhi usi table/route par. UUID leak = internal photo public. (Security L-5, [DA] M10)
**Fix:** `admin_uploads` me public flag; QC uploads admin-auth ke peeche.

**M-29. [DA] Internal SKU public API me leak (product endpoint)**
`product.js` `setComponents` raw bhejta hai jisme `sku: 'AAN-3083A'` hai — "SKU kabhi payload me nahi" rule tootta hai. Catalog endpoint sirf count bhejta hai (sahi). API expert ne bhi note kiya: `sizeDiagram/scaleDiagram` URLs me `model_id+variant` jata hai. ([DA] M16, API L-13)
**Fix:** setComponents se sku strip (sirf size_printed); diagram URLs se model ref hatao.

**M-30. Admin-uploaded images DB me base64 TEXT**
`admin_uploads.data_url` — har cache-miss = DB query + ~6MB base64 decode; TOAST bloat, slow backup, Neon storage cost. Code comments khud object-storage ko future mante hain. (Perf M9, DB M-8)
**Fix:** pilot ke liye theek; volume se pehle object storage (R2/S3/Vercel Blob).

---

## 🟡 LOW — fix-list me daalo, launch rokne wale nahi

**API contract / error quality:**
- 429 shape inconsistent: `Retry-After` header kabhi nahi; handlers `retryAfterSec` ignore karke hardcoded 3600 bhejte hain. (API L-1)
- Creates 200 dete hain, 201 nahi; health 503 ka shape error-envelope se alag; error codes (`'METHOD'`, `'CONSENT'`, `'BAD_ACTION'`) ek registry me nahi. (API L-2)
- Naming mix: `order_number` (snake) + `seedPackets` (camel); list shapes `{total,orders}` vs `{rows,count}` vs `{products}`. (API L-3)
- `price.js` error-mapping fragile regex — validation message me "column/password" shabd aate hi 400 ki jagah 500. (API L-4)
- Auth-before-method ordering inconsistent (unauth wrong-method → 401/403 vs 405). (API L-5)
- `creator-apply` race: check-then-insert, `creators.customer_id` UNIQUE nahi → parallel apply = 2 rows/codes. (API L-6, DB L-7)
- Support tickets: empty message allowed, dedupe nahi, ticket-number collision (2-byte random) par 500. (API L-7, [DA] LOW-25)
- Silent coercions: profile address <10 chars silently ignore; cart garbage-qty `dropped` me report nahi; `setThreshold` `parseInt('3abc')=3`; admin login email trim nahi. (API L-8)
- LIKE wildcards unescaped admin search me (catalog `escLike` karta hai, adminOps nahi). Admin-only. (API L-9)
- Route parity drift: dispatch-only routes local `server.js` me nahi — local test 404, prod 200. (API L-10)
- Check-in duplicate = 400 (409 sahi hota); cron/setup secret compare timing-safe nahi (`!==` — Security L-1 bhi). (API L-11)
- Newsletter unsubscribe GET state-change (prefetcher risk, industry-standard); unsub token rotate nahi hota; `already` flag subscriber enumeration deta hai. (API L-14, [DA] LOW-26)
- Admin mutations par idempotency nahi: `adjustStock/adjustPoints` double-POST = double apply. Admin-only. (API L-15)
- `closeOrder` me order-exists check missing → bad id par 500 (404 hona chahiye). (Orders LOW-2, [DA] LOW-1)
- dispatch fallback me `decodeURIComponent` malformed `%` par URIError crash. ([DA] LOW-3)
- `advanceFulfilment` latent `ci=-1` path — aaj unreachable (paid+confirmed guard), future state add ho to resurrection risk. (Orders LOW-6)
- `input.source` client-controllable (reporting pollution); cart >50 items silently slice. (Orders LOW-7)

**Orders/points logic:**
- Config cache 60s cross-instance staleness — price change ke baad ≤60s purane bundle prices par order possible; `config_version` record hota hai, audit possible. (Orders LOW-3, [DA] LOW-20)
- `undoConfirm` creator commission reverse nahi karta — cancel-after-undo par pending row bachi rehti hai. ([DA] LOW-5)
- Replacement orders counted-mode me stock reserve/deduct nahi karte — inventory leak (vendor mode me moot). ([DA] LOW-6)
- QC gate arbitrary photoRef strings ginta hai — verified uploads nahi (insider-only). ([DA] LOW-7)
- verifyPayment vendor-gate exemption actor-naam prefix `webhook:` par hai — us naam ka admin gate bypass karega. Explicit flag use karo. ([DA] LOW-8)
- `changePassword` par current-password guesses ki rate-limit nahi. ([DA] LOW-9)
- Points 'locked' lifecycle dead hai — earn confirm par turant available (delivery se pehle). **Founder intent confirm karo** — unlock-after-delivery tha ya turant? ([DA] LOW-19)
- referralReward fraud-check exact address-string match hai — extra space se bypass. ([DA] LOW-31)
- Counted-mode me sweeper vs verifyPayment lock-order deadlock possible → 40P01 → 500, retry nahi. ([DA] LOW-22)
- orderAction ka audit insert commit ke baad alag query — fail ho to admin retry → double partial refund (cumulative cap rokta hai). ([DA] LOW-16)

**Security defence-in-depth:**
- Secret comparisons `!==`/`===` (timing side-channel) — setup-once, cron, WhatsApp verify token. Fix: `timingSafeEqual`. (Security L-1)
- `GET /api/v2/track?phone=` — phone URL/logs/history me. POST maujud hai, GET deprecate karo. (Security L-4, [DA] LOW-13)
- Dynamic SQL identifiers (`SET ${field}`) — aaj whitelisted/safe, pattern fragile. LIMIT/OFFSET parametrize karo. (Security L-6)
- `req.ip` pehle `X-Forwarded-For` par bharosa — Vercel par sahi; kabhi self-host ho to spoofable. (Security L-8)
- No admin 2FA (known future step, launch blocker tracked); admin 12h / customer 30d sessions, idle timeout nahi. (Security L-9, [DA] LOW-10)
- HSTS explicit nahi (Vercel custom domain par add karta hai); `/health` public DB ping (fingerprinting only). (Security L-10)
- `requestCode` victim ka in-flight code maar deta hai (3/hr limit ke andar DoS). ([DA] LOW-12)
- audit_log append-only sirf convention se (ek hi DB user sab edit kar sakta hai). ([DA] LOW-30)

**DB schema hygiene:**
- Free-text statuses bina CHECK/ENUM (`customers.status`, `orders.source`, `product_images.officer_status` — `Approved` typo = image storefront se gayab). (DB L-1)
- Nullable fields jo NOT NULL hone chahiye: `products.category_id`, `orders.address_snapshot/pincode`. (DB L-2)
- Missing non-negative CHECKs (`orders.offer_value_paise`, `points_ledger` sign-by-type, `discount <= goods` direct check, etc.). (DB L-3)
- `NUMERIC` bina precision/scale — `6.0000001%` drift possible. Money safe hai (BIGINT paise). (DB L-4)
- `orders` me `updated_at` nahi; `updated_at` trigger kahin nahi (app-maintained). (DB L-5)
- Uniqueness gaps: `fulfilment_tasks/shipments/qc_records.order_id` unique nahi (intentional history? confirm karo); `referrals (referee, order)` unique nahi. (DB L-7)
- Format checks app-only (phone/pincode/email patterns); `admin_users.email` case-sensitive unique (`A@x` + `a@x` = do admins). (DB L-8)
- **AAN-3048 "Kala Jaali" ₹525** — card bands (450/500/600/750/900) se bahar ekmatra price. **Founder confirm: intentional ya typo?** (DB L-9)
- Retention: `rate_limits`, `customer_login_codes`, `webhook_inbox.raw_body` bina cleanup badhte rahenge. (DB L-10)

**Performance/misc:**
- bcryptjs sync compare event-loop ~300ms block; DUMMY_HASH har cold-start par banta hai. (Perf L1, [DA] LOW-29)
- account.js duplicate query + per-order 4 correlated subqueries. (Perf L2)
- Legacy stubs `api/order.js`, `api/price.js` Vercel Hobby ke 12 function slots me se 2 barbaad karte hain. (Perf L4)
- Cron din me ek baar — reservation-expiry (30-min rule) counted mode me effectively 24h; webhook replay 24h late. ([DA] LOW-32)
- product-page/collection-page me BASE hardcoded `aangan-store-v2.vercel.app` — custom domain ke baad canonical/OG galat. ([DA] LOW-33)
- `AANGAN_ALLOW_TEST_MODE=true` prod me reh gaya to test orders dashboard money se gayab — startup warning nahi. ([DA] LOW-28)
- Schema-version boot check nahi — code pehle deploy, migration baad me = naye columns par 500. ([DA] LOW-21)
- Seed `catalogue.json` ko blind trust karta hai (image file existence check nahi — current file verify ki gayi: 88 products, dup 0, saaf hai). ([DA] LOW-23)
- Admin create actions me MAX+1/SELECT-then-INSERT races → concurrent admin par 500. ([DA] LOW-17)
- Product-level `image_approval` storefront padhta hi nahi — admin control dead hai (asli gate per-image officer_status). ([DA] LOW-18)

---

## ✅ PASS — jo sahi hai (verify kiya gaya)

- **Money:** BIGINT paise har jagah, zero float; `CHECK (total = goods - discount + shipping)` DB me; rounding safe (whole-rupee enforced, coupon `Math.floor`).
- **Server-side re-price:** `placeOrder` sirf pid+qty leta hai; client price/total kahin read nahi hote (probe-verified); `sessionCustomerId` handler ke baad overwrite — forge nahi ho sakta.
- **COD-off solid:** order API me payment-method input hi nahi; method hardcoded `upi_manual`; DB CHECK sirf `upi_manual|gateway|replacement`; response copy honest.
- **Payment states honest:** order `pending` born hota hai; `paid` sirf named admin verify (vendor-tick gate) ya signed webhook `payment.captured` + exact amount. Gateway secret unset = sab events rejected, process nahi. Koi fake-success path nahi.
- **Oversell (counted mode):** atomic conditional UPDATE, rowcount 0 = OUT_OF_STOCK, tx rollback. Vendor mode me paisa vendor YES se pehle verify nahi hota.
- **State machines guarded:** verify/fulfil/cancel/refund sab state-checked + FOR UPDATE; QC gate (≥3 photos + passed, koi override nahi); refund cumulative cap; two-step refund with rollback.
- **Coupon/points margin:** teen layers (redeem cap, per-order cap, ROLLING-5 5%); probe: 100% coupon → applied sirf ₹50. Points double-spend: customer row FOR UPDATE + reserved counting.
- **SQL injection:** parameterized `$1…$n` har jagah (full grep sweep); catalog search LIKE-escaped + bound.
- **Auth:** bcrypt-12 + dummy-hash timing; brute-force lockout; 256-bit tokens SHA-256-hashed, revocable; OTP 10-min, atomic 5-attempt cap (online path), atomic single-use consume; dev-echo prod me hard-blocked.
- **IDOR:** customer id sirf session se; track/cancel uniform 404 (existence oracle nahi); idempotency key phone-bound.
- **Webhooks:** HMAC-SHA256 raw body + timingSafeEqual, fail-closed, inbox-first dedupe `(provider,event_id)` UNIQUE.
- **Admin gate fail-closed:** `ADMIN_ENABLED === 'true'` teeno jagah; har admin handler `authenticate` pehle (21/21 grep-verified); role `deny()` mutations par.
- **Uploads:** magic-byte type match + script-marker scan; images `nosniff` + immutable cache.
- **XSS:** API JSON only; server meta `escHtml` + JSON-LD escaping; frontend `esc()` consistent.
- **CORS:** koi `Access-Control-*` nahi → same-origin default-deny; Bearer auth → CSRF N/A.
- **Error hygiene:** `fail()` 5xx generic, SQLSTATE leak nahi (R20 verified).
- **Secrets:** code me koi hardcoded credential nahi; `DATABASE_URL` env-only; dashboard sirf boolean flags dikhata hai.
- **Inventory invariants:** `available` GENERATED + CHECKs; idempotency walls (orders key UNIQUE, webhook inbox UNIQUE, one-active config, one-current-image-per-slot, one-checkin-per-IST-day).
- **Seed data:** 88 products / 511 images / 8 categories exact; 511/511 image files exist, 0 orphan; Hindi fields 88/88; spaces locked-8 ke andar; `set_eligible_base` = exactly 38×₹450; **sizes PDF se 21/21 match**; 64 unlabelled sizes par height assumed nahi (rule sahi lagu hai); MRP = selling price (fake gap nahi).
- **DB-down behaviour:** generic 500, health 503, product page static fallback + frontend honest error card.
- **Cron auth fail-closed**; sweeper idempotent + audit record + dashboard visibility.
- **setup-once:** Bearer CRON_SECRET gated + fail-closed VERIFIED; delete-after-use plan code + commit me confirmed.

---

## Checker Addendum — coverage gaps jo 6 experts se miss hue (independent checker, PASS-WITH-FIXES)

Checker ne report ke 12 bade daave spot-verify kiye — **sab sahi nikle, ek bhi jhootha daava nahi** (numbers exact: 43 FKs, 9 indexes, 46 dead 405s). Neeche wo areas hain jo audit ne cover nahi kiye — fix round se pehle ek chhota addendum audit inhe band kare:

**A-1. MEDIUM — Email subsystem poora miss** (`lib/email.js` Resend + order.js fire-and-forget hook): `fetch` par timeout nahi, silent `.catch(()=>{})`, recipient request-body ke `b.email` se (order rate-limit ke andar arbitrary-address email trigger possible), serverless freeze me email silently lost. Abhi key bina inert hai — launch-risk low, coverage hole asal hai.

**A-2. MEDIUM-LOW — Dead tables + DPDP consent gap:** `shop_the_look`, `consent_records`, `campaign_gifts` ka code me zero use; `bundles` sirf likhi jati hai, kabhi padhi nahi (pricing config JSON padhta hai — dual source-of-truth risk). Sabse important: **`consent_records` dead hai aur order-time par consent kahin record nahi hota** (sirf newsletter consent hai) — DPDP consent-evidence gap. **Founder decision: table use karo (order par consent record) ya drop karo.**

**A-3. LOW-MED — Pause switches (`ops_state`) unaudited:** points/seeds/referral pauses + site_settings storage — admin control surface kisi expert ne nahi dekha (code me `deny()` hai, sahi lagta hai, par unaudited hai).

**A-4. LOW-MED — Test-only duplicate pricing** (`api/_catalog.js` + `api/_pricing.js`): tests purani pricing implementation par pass ho sakte hain jabki prod nayi par hai — drift risk.

**A-5. LOW — Naam se miss hue routes (functionally zyadaatar cover):** `admin/overview` (dusra dashboard endpoint, 6 sequential queries + silent catch — poora miss), `site-settings` public (har page-load par 2 DB hits bina cache — H-5 class), `auth/logout` + `admin/logout` (code sahi hai), `admin/whatsapp`, `admin/sweep-run`. Check-in streak/monthly-cap depth, `scripts/sweep.js`, `scripts/gen-sitemap.js`, product-page har request par template `readFileSync` — sab unnamed par code solid mila.

**Checker corrections:** report ka "21/21 admin authenticate" thoda loose hai (21 files me 19 authenticate karte hain, login/logout nahi — substance sahi). H-3 par ek nuance: config-file path par stock-mode validation pehle se hai (`adminOps:429`), sirf env path khula hai. Route parity: dispatch-only asal gaps `GET product` (bare) + `GET track` (bare) hain; `p-page`/`c-page` server.js me `/p/` `/c/` special-case se handled hain.

---

## Founder decisions needed (fix round se pehle)

1. **₹450 card truth hai?** (H-11) — PDF par ₹300 purana card hai. Ek line confirm: "₹450 hi truth hai."
2. **AAN-3048 "Kala Jaali" ₹525** — intentional ya typo? (DB L-9)
3. **Points unlock kab?** (LOW) — aaj earn confirm par turant available hai (delivery se pehle). Intent delivery ke baad tha to behaviour badalna hoga.
4. **Admin creation route** (M-1) — setup-once me one-time create-admin action add karun (setup ke baad delete), ya alag secure step? *(Note: setup-once ab delete ho chuka hai — `a80df02` — to ab alag secure step hi bacha hai.)*
5. **Consent records** (A-2) — `consent_records` table use karo (order par consent record karo) ya drop karo?

## Suggested fix order (founder haan ke baad)

1. **Launch-gate chhota pack:** H-4 (timeouts + pool error listener, ~6 lines) → H-5 (catalog Cache-Control, 1 line) → H-6 (pooled DATABASE_URL confirm + region pin) → H-1 (price cap + rateLimit) → H-3 (stock mode validation) → M-2 (includeFiles fix) → M-1 (admin creation) → H-2 (setup ke turant baad setup-once delete + secret rotate)
2. **Pehla order se pehle:** M-3 (duplicate pid fold), M-4 (idempotency mandatory), M-5, M-6, M-9 (export gate), H-7 (body cap), H-8 (rate limits), M-29 (SKU strip)
3. **Launch ke baad round:** M-18 (indexes), M-11/M-12/M-15 (API contract), M-10 (CSP), M-21 (observability), H-9/H-10 (FK policy + seed verify), baaki LOW batch

## 100x traffic par pehle kya tootega (order me)

1. Neon connections (direct endpoint hua to) — H-6
2. Catalog endpoint (bina CDN cache, har visitor = 5 queries) — H-5
3. Timeout cascade (ek slow query pool rokegi) — H-4
4. Cron sweep duration — M-16/M-17
5. Index-less scans (dashboard, liability, account) — M-18

## Launch env checklist (Devil's Advocate, saboot ke saath)

| Cheez | Na ho to kya hoga |
|---|---|
| `DATABASE_URL` (Neon **pooled** + sslmode) | Har API 500, shop khaali |
| Migrations + seed (setup-once) | `getConfig` throw → har price/order 500 |
| `ADMIN_ENABLED=true` + admin user bana ho | Pehla order confirm hi nahi hoga (M-1) |
| `CRON_SECRET` | Sweepers kabhi nahi chalenge |
| `AANGAN_STOCK_MODE` unset ya `vendor` | Typo = H-3 wala total band |
| `AANGAN_ALLOW_TEST_MODE`, `CUSTOMER_CODE_DEV_ECHO` unset | Test orders invisible / code echo risk |
| `WHATSAPP_NUMBER` (bina +, bina space) | wa.me button/link toota hua |
| `INTERNAL_ALERT_PHONE` | New-order alerts 'unconfigured' par atke |
| setup-once **delete** after use | H-2 wala backdoor zinda |
| `PAYMENT_WEBHOOK_SECRET` | Gateway events sab rejected (gateway-live par lazmi) |
| `WHATSAPP_ACCESS_TOKEN` + `WHATSAPP_APP_SECRET` + `WA_VERIFY_TOKEN` | WhatsApp updates/webhook band |
| `RESEND_API_KEY` + `EMAIL_FROM` | Order emails band (abhi inert, key bina) |
| `ADMIN_SETUP_*` (4 vars) | Admin creation script kaam nahi karega |
| `AANGAN_SEED_FORCE` | Set reh gaya to seed live-guard bypass (unset rakho) |

*(Checker note: code kul 22 env vars padhta hai; upar wali list ab complete hai. `NODE_ENV`/`VERCEL` dev-echo guard ke liye, `PORT` local server ke liye — trivial.)*

---

**Devil's Advocate verdict (FIX-POWER):** H-1, H-2, H-3 fix hue bina backend "done" nahi. M-1 (admin creation) aur M-2 (setup-once Vercel verify) pehle din ke blockers hain — warna pehla order pehle din hi atkega.

**Audit limits:** Live Neon DB touch nahi hua (task rule) — applied-migration state, live counts, EXPLAIN plans UNVERIFIED. Backend test suite (216) is round me re-run nahi hua. Live-DB-dependent behaviours code-read + local repro se infer kiye gaye hain.
