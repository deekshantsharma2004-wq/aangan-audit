# Aangan — Connect-Ready Plan: Social + Automation Connections (2026-12-06)

**Status: PLAN ONLY — koi build/deploy is round me nahi. Founder haan ke baad build.**
Founder order (2026-12-06, Website Development System chat): social connections honge leads/sales ke liye — Meta (Facebook + Instagram), WhatsApp (official Meta API only, unofficial kabhi nahi), LinkedIn. Abhi connected NAHI hain. Rule = **CONNECT-READY**: backend/code poora ready rakho taaki founder sirf ek connect step (account/KYC/key) kare aur phir direct working ho jaye. **Fake-live kabhi nahi** — jo connect nahi, wo "setup me hai".

Is report me: (1) current-state audit saboot ke saath, (2) lazmi connect-ready table, (3) connection-wise plan, (4) Admin V64 integration sketch-mapping, (5) code-build list order me, (6) legal/policy notes sources ke saath, (7) founder ke connect steps simple shabdon me, (8) kya OFF rahega jab tak connect na ho.

Evidence: repo `~/workspace/terracotta-pots/aangan-store/` HEAD `a80df02` (Neon live, 88 products) ka code padhkar verified 2026-12-06. "Ready" daava sirf wahi jahan code asal me hai; independent checker is report ke ready-daavo ko code se match karega.

---

## 1. Current-state audit — kya hai, kya aadha hai, kya missing hai

### 1.1 WhatsApp (official Meta Cloud API) — STRUCTURE READY, SENDER MISSING

| Cheez | Status | Saboot |
|---|---|---|
| DB tables | **READY** | `whatsapp_config`, `wa_templates`, `wa_optins`, `message_jobs`, `webhook_inbox` — `db/migrations/004_operations_messaging.sql:49-104` |
| Templates seed | **READY (pending)** | 18 templates seeded status `pending` — `db/seed/seed.js:124-136` (order_confirmation, payment_received, order_shipped, delivered_care_review, abandoned_bag_reminder (marketing), back_in_stock (marketing), alert_* internal, …) |
| Webhook receiver | **READY** | `api-handlers/v2/webhooks/whatsapp.js` — GET verify (`WA_VERIFY_TOKEN`), POST HMAC-SHA256 signature raw body par (`WHATSAPP_APP_SECRET`), inbox-first, dedupe `UNIQUE(provider,event_id)`, `processMeta` delivery status → `message_jobs` update; inbound message kabhi action execute nahi karta (`lib/webhooks.js:41-56`) |
| Admin WhatsApp panel | **READY (read-only)** | `GET /api/v2/admin/whatsapp` → `lib/adminOps.js:368` `whatsappOverview()` — config env set/not-set (values kabhi nahi), templates, opt-in counts, job counts, recent jobs; UI section `assets/admin.js:510` |
| Job queue | **PARTIAL** | `message_jobs` table + freshness sweeper (`lib/sweepers.js:104` — sender na ho to jobs queued rehte hain, drop nahi hote) — lekin production me sirf **ek** jagah job banta hai: new order par `internal_alert` (`lib/orders.js:344`). Customer updates (confirmation/shipped/delivered) ke jobs **kahin nahi bante** (ek test-fixture insert `tests/run-tests.js:454` me hai — test only) |
| **Sender (asal bhejna)** | **MISSING** | Poore codebase me `graph.facebook.com` par koi call nahi hai. Env set hone par bhi kuch nahi jayega — sender code banana baki hai |
| OTP delivery | **MISSING (gap)** | `lib/customerAuth.js:27-53` code banata hai aur env set ho to `sent:true` bolta hai (line 50), lekin delivery call hi nahi hai. Env lagte hi ye jhootha "sent" bolega — sender ke saath fix lazmi |
| Opt-in capture | **MISSING** | `wa_optins` table hai, admin me counts dikhte hain, lekin **koi code opt-in likhta nahi** — checkout par koi checkbox nahi (cart.html grep: 0 matches) |
| Click-to-chat (wa.me) | **READY (env-gated)** | `site-settings` `WHATSAPP_NUMBER` env se number deta hai (empty = button nahi); order response me `whatsappUrl` (`api-handlers/v2/order.js:56`); referral share `wa.me/?text=` (`cart.html:361`, `account.html:143`) |
| Env gates | — | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_NUMBER`, `WHATSAPP_APP_SECRET`, `WA_VERIFY_TOKEN`, `INTERNAL_ALERT_PHONE` — sab khaali (founder step) |

### 1.2 Email (Resend) — CODE READY, KEY MISSING

| Cheez | Status | Saboot |
|---|---|---|
| Sender | **READY** | `lib/email.js` — Resend API, env-gated (`RESEND_API_KEY` + `EMAIL_FROM`), bina key safe no-op; order confirmation email wired hai |
| Newsletter | **READY (capture only)** | `api-handlers/v2/newsletter.js` — consent-first (`consent:true` lazmi), token unsubscribe, `newsletter_subscribers` table; bhejna provider connect ke baad |
| Known defect | FIX PENDING | Backend audit 2026-12-06 A-1: `fetch` par timeout nahi, silent catch — connect se pehle chhota fix recommended |

### 1.3 Analytics (Umami / Clarity / Meta Pixel) — LOADERS READY, CONFIG + CSP BLOCKER

| Cheez | Status | Saboot |
|---|---|---|
| `track()` helper + loaders | **READY (inert)** | `assets/app.js:16-95` — Umami (cookieless), Clarity, Meta Pixel loaders `window.__AANGAN_ANALYTICS__` config se chalte hain; personal-data keys sanitised; GA4 event-forward agar `gtag` ho |
| Config set hona | **MISSING** | `__AANGAN_ANALYTICS__` kisi HTML me set nahi hai — founder ko ID paste karna hai (ya code se env/site-settings se serve karna hai — build list me hai) |
| **CSP blocker** | **BLOCKED** | `vercel.json` CSP: `script-src 'self' 'unsafe-inline'`, `connect-src 'self' https://api.postalpincode.in` — ID milne par bhi `connect.facebook.net` / `clarity.ms` / `cloud.umami.is` ke scripts **browser block karega**. Enable karte waqt CSP extend karna lazmi |
| Event spec | **READY** | `ANALYTICS_AND_AUTOMATION_SPEC_2026-12-05.md` §1 — 10 events privacy-safe props ke saath |

### 1.4 Attribution (UTM / order source) — AADHA

| Cheez | Status | Saboot |
|---|---|---|
| `orders.source` column | **READY (unused)** | `db/migrations/003_commerce.sql:42` — `website \| legacy_device_order`; order handler `input.source` leta hai (`lib/orders.js:237`) lekin **frontend kabhi bhejta nahi** — hamesha `website` |
| UTM capture | **MISSING** | `utm_*` poore codebase me 0 matches — reel/post se aaya customer pehchanna abhi impossible hai |
| Creator attribution | **READY** | `?creator=CODE` → sessionStorage (`assets/app-part2.js:445`), `creators` table (migration 005), `earn_creator` points type, admin Creators section |
| Referral + Points | **READY** | `lib/points.js` (append-only ledger, settle-on-confirm), `lib/checkin.js`, referral config-driven (`lib/orders.js:92-116`) — policy launch founder approval par (margin-calc ke saath) |

### 1.5 Payment gateway — WEBHOOK READY, CHECKOUT MISSING

| Cheez | Status | Saboot |
|---|---|---|
| Webhook processor | **READY** | `lib/webhooks.js:62` `processPayment` — sirf `payment.captured`, amount match + state gate, warna record+flag; `PAYMENT_WEBHOOK_SECRET` env |
| Checkout/session creation | **MISSING** | Gateway (Razorpay/Cashfree) chuna hi nahi gaya — KYC founder step; checkout code uske baad banega. COD OFF locked hai, prepaid-only |

### 1.6 Social presence — MISSING (sirf meta tags hain)

| Cheez | Status | Saboot |
|---|---|---|
| OG/Twitter meta tags | **READY** | Har page par og + twitter tags + og-image |
| Social profile links (footer/header) | **MISSING** | Kisi HTML me instagram/facebook/linkedin URL nahi hai — profiles bane hi nahi |
| Share buttons | **PARTIAL** | Sirf WhatsApp referral share hai; product share (WA/IG/copy-link) nahi |
| Cron/sweepers | **READY** | `vercel.json` daily 03:30 UTC → `/api/v2/cron/sweep` (`CRON_SECRET` bearer, fail-closed) |

### 1.7 Privacy promise (pehle se live)

`privacy.html:40` — "we do not send marketing messages on it without your separate permission, and you can withdraw that permission at any time." Ye vaada site par pehle se hai — har automation iske andar rahega.

---

## 2. LAZMI TABLE — Kya connect karna hai → Connect ke baad kya automatic hoga → Code status

| # | Kya connect karna hai (founder ka ek step) | Connect ke baad kya AUTOMATIC hoga | Code status |
|---|---|---|---|
| 1 | **WhatsApp Business number + Meta verification** (alag business number, Meta Business Portfolio, WABA, permanent token) | Order confirmation, payment received, packed, shipped, out-for-delivery, delivered + care/review, refund updates — sab WhatsApp par automatic; login OTP WhatsApp par; internal alerts (new order, low stock) founder ke number par | **PARTIAL** — tables/webhook/admin ready; **sender + job-creation + OTP delivery + opt-in capture banana baki** (§5 P1) |
| 2 | **WhatsApp templates approval** (Meta ko 18 templates submit — founder ke account se) | Upar wale saare messages bina 24h-window ke bhi ja sakenge (utility templates) | **READY (seed)** — 18 templates `pending` status me seed hain; approval ke baad status `approved` sync hoga (code chhota sa baki) |
| 3 | **Meta Business Portfolio + Facebook Page + Instagram Professional account** (teeno link) | Site footer me social links live; har reel/post se site par traffic; Pixel se ad-audience banna shuru (ads jab founder chahe) | **PARTIAL** — OG tags ready; footer links + share buttons banana baki (§5 P4); Pixel loader ready par CSP fix baki |
| 4 | **Meta Pixel ID** (Business Portfolio se) | PageView + funnel events Meta ko; baad me ads chalane par retargeting audience ready milega | **PARTIAL** — loader ready (`assets/app.js:64-71`), config-set + CSP extension + DPDP consent banner baki (§5 P2) |
| 5 | **Umami site ID** (free account) | Privacy-safe analytics live — kitne log aaye, kaunsa pot dekha, kahan ruke (koi cookie nahi, banner nahi chahiye) | **PARTIAL** — loader ready; config ko env/site-settings se serve karna + CSP baki (§5 P2) |
| 6 | **Resend API key + domain verify** (SPF/DKIM DNS records) | Order confirmation email automatic; "Mitti letters" newsletter bhejna possible | **READY** — sender complete, sirf env vars; chhota timeout fix recommended (§5 P3) |
| 7 | **LinkedIn Company Page** (personal profile se page banana) | Footer me LinkedIn link; B2B/wholesale enquiries ka raasta | **MISSING (link only)** — page bante hi footer link (5-min kaam, §5 P4). API automation plan nahi (LinkedIn API restricted hai, manual posting) |
| 8 | **Payment gateway KYC** (Razorpay ya Cashfree — founder choose karega) | Online payment live; payment confirm hote hi order auto-confirm + points settle | **PARTIAL** — webhook processor ready; checkout creation code gateway choice ke baad (§5 P5) |
| 9 | **DLT registration (SMS)** — sirf agar SMS chahiye | OTP + updates SMS par bhi (WhatsApp ka backup) | **MISSING** — koi SMS code nahi; recommendation: **abhi defer** — WhatsApp authentication template OTP ke liye kaafi hai (₹0.115/msg) |
| 10 | **(Koi connect nahi) UTM attribution** — pure code | Har order ke saath record: kaunsi reel/post/ad se aaya (utm_source/medium/campaign) → Admin Reports me "kaunsi photo/reel se order aaya" | **MISSING** — code build (§5 P0, sabse pehle — bina iske social ka fayda naapa nahi ja sakta) |

---

## 3. Connection-wise plan

### 3A. WhatsApp — official Meta Cloud API (sabse bada fayda, sabse pehle)

**Founder ko kya karna hai (ek-ek step, simple):**
1. Ek **alag business mobile number** tay karo (personal [founder's personal number — redacted] **kabhi nahi** — wo test/connections only hai; ye number customers ko dikhega). Number par pehle se normal WhatsApp account na ho (ho to pehle delete karna padega).
2. `business.facebook.com` par **Meta Business Portfolio** banao (business naam, address, website) — ye Meta ka "company account" hai.
3. `developers.facebook.com` par app banao, WhatsApp product add karo → **WABA** (WhatsApp Business Account) banta hai, test number milta hai.
4. Apna business number add + verify (SMS/call code), **display name** "AANGAN" approval ke liye jayega.
5. **Business verification** submit karo (legal naam, address, GST/tax doc) — iske bina daily limit sirf ~250 unique customers aur kuch features band rehte hain.
6. **Permanent access token** banao (Business Settings → System Users) — setup screen wala token 24 ghante me expire ho jata hai.
7. Webhook URL + verify token Muse dega (site ka `/api/v2/webhooks/whatsapp` pehle se ready hai) — founder sirf Meta dashboard me paste karega.
8. 18 templates submit karo (Muse har template ka exact text + category ready karke dega) — approval aam taur par 24 ghante ke andar.
9. Token/secret values **Secure Vault / Vercel env** se jayengi — chat me kabhi nahi. Muse env ke **naam** dega: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_NUMBER`, `WHATSAPP_APP_SECRET`, `WA_VERIFY_TOKEN`, `INTERNAL_ALERT_PHONE`.

**Connect ke baad automatic:**
- Har order event par customer ko WhatsApp: confirmation → payment instructions → payment received → packed (QC) → shipped → out for delivery → delivered + care/review request → refund initiated/completed.
- Login OTP WhatsApp authentication template se (rate-limited pehle se hai — `lib/customerAuth.js`).
- Founder ko internal alerts: new order, payment proof, QC pending, dispatch due, low stock, dispute.
- Delivery/read status webhook se Admin me live (pehle se wired hai).
- Abandoned-bag reminder + back-in-stock (marketing templates) — **sirf opt-in customers ko**, pause switch ke saath.

**Code me banana baki (§5 P1):**
1. `lib/whatsapp.js` sender — `graph.facebook.com` Cloud API `POST /{phone-number-id}/messages`, template message payload, provider_msg_id save, retry/backoff, status → `message_jobs`.
2. Queue drainer — cron sweep me `queued` jobs uthakar bhejna (freshness rule pehle se hai).
3. Customer-update job creation — order/payment/fulfilment transitions par sahi template ke jobs (abhi sirf internal_alert banta hai).
4. OTP delivery — `customerAuth.requestCode` me authentication-template send call; env-na-ho to honest "unavailable" (abhi ka `sent` daava fix hoga).
5. Opt-in capture — checkout par alag unticked checkbox ("Order updates on WhatsApp" transactional; marketing ke liye alag), `wa_optins` write, account page se withdraw. Bina opt-in marketing kabhi nahi (Meta policy + DPDP + site ka privacy vaada).
6. Template status sync — Meta se approved/rejected status `wa_templates` me (admin me dikhega; sirf `approved` templates bheje jayenge).

**Cost (Meta official India rate card, per delivered message, +18% GST):** Utility ₹0.115 · Authentication ₹0.115 · Service ₹0.115 (har number par pehle 1,000 service messages/month free) · Marketing ₹0.8631. Matlab: ek order ke ~6 utility updates ≈ ₹0.70 + GST. Direct Cloud API par koi platform fee nahi (BSP lene par ₹999–2,999/mo extra — **recommendation: direct Cloud API, BSP nahi**, code humara apna hai). Sources §6.

**Legal/policy:** Business-initiated message sirf approved template se; customer ke message ke baad 24-hour service window me free-form reply; opt-in lazmi (Meta policy); quality rating girne par limit kam/ban ho sakta hai — isliye marketing sirf opt-in + kam frequency. Unofficial tools (Baileys/web.js) **banned** — number ban risk + founder rule.

### 3B. Meta — Facebook Page + Instagram (leads/sales ka raasta)

**Founder steps:** (1) Facebook Page "AANGAN" banao (Business Portfolio ke andar); (2) Instagram account ko **Professional (Business/Creator)** karo, public rakho; (3) IG ko Page/Portfolio se link karo; (4) Profile me site link + WhatsApp number (jab WhatsApp live ho).

**Connect ke baad automatic:**
- Site footer me FB/IG links (code §5 P4).
- Har post/reel ke link me UTM lagne se Admin Reports me dikhega kaunsi reel se kitne order aaye (§5 P0 ke baad).
- Pixel live hone par site visitors ki audience banti rahegi — ads baad me jab founder chahe (abhi ads plan nahi).

**Code baki:** footer social links (site-settings se URLs, empty = hidden — feature-toggle rule), product share buttons (WhatsApp + copy link; IG share web se direct nahi hota — copy-link hi raasta), Pixel config + CSP + consent banner (§5 P2).

**API publishing (future, optional):** Apne hi Page/IG par code se post karne ke liye **App Review nahi chahiye** (Standard Access — app roles wale logon ke liye free; Advanced Access + Business Verification sirf dusron ke accounts ke liye). Content Publishing API free hai, scheduling parameter nahi hai (timing humara cron dega). Ye Phase-2 hai — pehle manual posting + UTM naapna, automation baad me. Sources §6.

### 3C. LinkedIn Company Page

**Founder step:** Personal LinkedIn profile se Company Page banao (page admin wahi profile hota hai), logo + about + website link.
**Automatic:** Footer link live. Isse zyada kuch nahi — LinkedIn API third-party posting par sakht hai; B2B/wholesale enquiries manual handle hongi. Pot business ke liye LinkedIn secondary hai — pehle IG/WA.

### 3D. Email — Resend

**Founder steps:** (1) Resend account (free 3,000 emails/mo, 100/day — verified 2026-12-05, `lib/email.js` header); (2) domain verify (DNS me SPF/DKIM records — Muse exact records dega, founder DNS me paste karega; domain abhi founder step hai); (3) API key → Vercel env `RESEND_API_KEY` + `EMAIL_FROM` (Secure Vault route).
**Automatic:** Order confirmation email har order par; newsletter bhejna possible (consent wale subscribers ko hi, unsubscribe link har email me — token system ready hai).
**Code baki:** Backend audit A-1 fix (fetch timeout + error logging) — chhota, connect se pehle karna hai (§5 P3).

### 3E. Analytics — Umami (default) + optional Clarity/Pixel

**Founder step:** Umami free account → site ID. Bas.
**Automatic:** Privacy-safe funnel data (view → add → checkout), koi cookie nahi, banner nahi chahiye.
**Code baki (§5 P2):** `__AANGAN_ANALYTICS__` ko HTML paste ki jagah **env/site-settings se serve** karna (founder ko code chhoona na pade); `vercel.json` CSP me `cloud.umami.is` (+ Pixel/Clarity domains jab enable hon) add karna; Pixel/Clarity/GA4 se pehle **DPDP consent banner** (cookies wale tools bina consent nahi — Launch Gate rule).

### 3F. SMS + DLT — DEFER (recommendation)

TRAI DLT registration: entity ₹5,000 + GST (≈₹5,900 one-time), header + har template approval, 5–10 business days. WhatsApp OTP (₹0.115) iska kaam kar dega; SMS tabhi jab WhatsApp delivery problem dikhe. Code abhi zero hai — plan me sirf note, build nahi.

### 3G. Payment gateway — KYC pending (founder step, pehle se tracked)

Razorpay 2%+GST / Cashfree 1.95%+GST (Discovery Report 2026-12-05). Webhook processor ready hai; gateway choose + KYC ke baad checkout creation code banega (§5 P5). Tab tak site ka sach wahi hai jo email me likha hai: "no online payment is taken on this site yet" — fake-live nahi.

### 3H. UTM attribution — pure code, koi connect nahi (sabse pehle build)

**Code (§5 P0):** (1) Landing par `utm_source/medium/campaign/content/term` + referrer + landing page → sessionStorage (creator pattern pehle se hai, `app-part2.js:445`); (2) order payload me bhejna; (3) `orders` me naye columns (migration); (4) Admin Reports me source-wise orders/revenue. Iske bina "kaunsi reel se order aaya" ka jawab kabhi nahi milega — isliye social push se **pehle** ye lagna chahiye.

---

## 4. Admin V64 integration — sketch-level mapping (build founder pick ke baad)

Admin V64 format report (`ADMIN_V64_FORMAT_2026-12-06.md`) me Reports section naya planned hai. Social/automation ke liye usi shell me ye mapping:

| Admin jagah | Kya dikhega | Data source (asal) | Status |
|---|---|---|---|
| **Reports → Order sources** | Orders + revenue by source (Instagram reel / FB post / WhatsApp share / direct / creator code), campaign-wise | `orders.utm_*` (P0 ke baad) + `creators` | Naya — P0 + Reports endpoint |
| **Reports → Sales by space/category, orders/day, most-ordered pots** | V64 plan ke charts (real counts only, "bestseller" label nahi) | `orders` + `order_items` | V64 plan me already (§5 step 3) |
| **Reports → WhatsApp delivery** | Bheje/delivered/read/failed counts, template-wise | `message_jobs` (webhook se live update hota hai) | Data ready, chart naya |
| **WhatsApp section (exists)** | + template status (approved/pending/rejected sync), + per-kind pause switches (marketing off karna ek tap), + test-send (sirf founder ke number par), + opt-in counts (pehle se hai) | `wa_templates`, `wa_optins`, `message_jobs` | Section hai (`admin.js:510`), controls naye |
| **Customers → CRM view** | Customer list + source column (kahan se aaya) + filter; order history (pehle se hai) | `customers` + `orders.utm_*` | List hai, source column naya |
| **Leads** | WhatsApp inbound messages (webhook inbox me record hote hain) → support ticket se link; newsletter subscribers list | `webhook_inbox`, `newsletter_subscribers`, `support_tickets` | Data hai, view naya (Phase-2) |
| **Dashboard** | + "Messages waiting" (pehle se hai), + aaj ke orders by source chhota strip | `message_jobs`, `orders` | Partially hai |

Rules jo yahan bhi lagenge: koi fake number nahi (0 orders = honest empty state), SKU customer-facing kahin nahi, internal notes customer surface par nahi, toggle OFF = feature poori tarah gayab.

---

## 5. Code-build list — order me (founder haan ke baad)

| Phase | Kya banana hai | Kyun is order me | Founder connect chahiye? |
|---|---|---|---|
| **P0** | UTM + source attribution (capture → order columns → Reports data) | Social push se pehle naapna ready ho; bina connect ke ho jata hai | Nahi |
| **P1** | WhatsApp sender (`lib/whatsapp.js`) + queue drainer + customer-update jobs + OTP delivery fix + opt-in capture (checkout checkbox + `wa_optins` write + withdraw) + template status sync | Sabse bada customer fayda; sender ke bina env bekaar hai | Code pehle, connect baad me (code env-gated inert rahega) |
| **P2** | Analytics config env/site-settings se + CSP extension + DPDP consent banner (Pixel/Clarity se pehle) | Umami turant live ho sakega; Pixel ads-time ke liye ready | Umami ID (free) |
| **P3** | Email A-1 fix (timeout/logging) + newsletter send flow | Resend connect hote hi safe sending | Resend key + domain |
| **P4** | Footer social links (site-settings driven) + product share buttons (WA + copy link) | Profiles bante hi live | FB/IG/LinkedIn profiles |
| **P5** | Payment checkout creation (gateway choose hone par) + webhook already ready | KYC ke baad hi | Gateway KYC |
| **P6** | SMS sender — **sirf agar zaroorat pade** | WhatsApp kaafi hai | DLT (₹5,900, 5–10 din) |

Har phase: builder ≠ checker, tests fresh (unit 24 + backend 216 pattern), Phone Visual Auditor gate frontend changes par, deploy sirf founder haan par.

---

## 6. Legal / policy notes (sources ke saath)

1. **WhatsApp pricing (Meta official India rate card, per delivered message + 18% GST):** Marketing ₹0.8631 · Utility ₹0.1150 · Authentication ₹0.1150 · Service ₹0.1150 (1,000 free service messages/month/number). Per-message billing 1 Jul 2025 se; service messages 1 Oct 2026 se charged. Sources: Meta WhatsApp Business Platform pricing page via rate-card reporting — https://wabb.in/blogs/how-to-choose-whatsapp-api-provider-india · https://www.indietoolkit.in/blog/whatsapp-business-api-pricing-india-2026 · https://eldor.ai/blogs/whatsapp-business-api-cost-india (sab 2026-12-06 ko check kiye; rates Meta quarter-days par badal sakte hain — connect se pehle dobara verify honge).
2. **WhatsApp setup requirements:** Meta Business Portfolio, WABA, verified phone number (normal WhatsApp par registered number nahi chalega), display name approval, business verification (bina iske ~250 unique customers/day limit), permanent token System User se, business-initiated messages sirf approved templates se (approval ~24h), 24-hour customer service window. Sources: https://360dialog.com/blog/whatsapp-api-getting-started/ · https://sfailabs.com/guides/how-to-get-whatsapp-business-api · https://alignovaclinic.com/meta-whatsapp-business-api-for-clinics/
3. **Meta App Review:** Apne hi Page/IG ke liye Standard Access kaafi hai — App Review + Business Verification sirf Advanced Access (dusron ke accounts) ke liye. Instagram Content Publishing API free; scheduling parameter nahi. Sources: https://apiwings.com/blog/meta-app-review · https://www.postzen.dev/blog/instagram-api-integration-guide
4. **DLT (SMS, TRAI TCCCPR 2018):** Entity registration ₹5,000 + GST (≈₹5,900), 6-char header, har template pre-approved, 5–10 business days total. Sources: https://www.springedge.com/dlt-information · https://charcha.ai/blog/dlt-registration-sms-india-guide
5. **DPDP Act 2023:** Consent free/specific/informed/unambiguous, purpose-separated (order data se marketing nahi bina alag consent), withdrawal utna hi aasan, main duties ~13 May 2027 (Rules notified 13–14 Nov 2025, 18-month phased). Site ka privacy vaada pehle se isi line par hai. Sources: https://wiseretail.in/policy/dpdp-act-and-retail-customer-data-explained · https://moctiya.com/guides/dpdp-act-for-marketers/
6. **Resend free tier:** 3,000 emails/month, 100/day (`lib/email.js` header, verified 2026-12-05 — connect se pehle fresh verify hoga).

*Ye notes planning ke liye hain, legal advice nahi. Bade decisions (DLT, gateway, DPDP notices) par CA/lawyer se confirm hoga — internal notes customer surface par kabhi nahi (permanent rule).*

---

## 7. Founder ke connect steps — simple list (ek-ek karke, jab haan do)

1. **Business WhatsApp number** tay karo (alag number — personal wala nahi).
2. **Meta Business Portfolio** banao (business naam/address/website) — 5 minute.
3. **Facebook Page + Instagram Professional** banao/link karo.
4. **WhatsApp API setup** — app + number verify + display name (Muse step-by-step guide dega, ek step ek baar me).
5. **Business verification** documents submit karo (GST/address proof).
6. **Templates submit** karo (text Muse ready dega).
7. **Token/keys** Secure Vault se do (chat me kabhi nahi) → Muse Vercel env set karega.
8. **Umami account** banao, site ID do.
9. **Resend account + domain DNS** (records Muse dega).
10. **LinkedIn Company Page** banao.
11. **Payment gateway KYC** (Razorpay/Cashfree — choose karna hai).

Har step par Muse ek hi step dega, poori list ek saath nahi (Neon guide wala pattern).

---

## 8. Kya OFF rahega jab tak connect na ho (fake-live guard)

- WhatsApp sending: **OFF** — jobs queue me dikhenge, admin me saaf likha hai: "INERT — no sends happen until the founder completes Meta onboarding and the env secrets exist" (`lib/adminOps.js` whatsappOverview, pehle se).
- OTP: env ke bina honest "unavailable" — **aur env ke saath bhi sender (P1) se pehle live nahi bolenge**.
- Analytics: koi script load nahi hota, koi data nahi jata — **koi fake ID code me nahi hai**.
- Email: key ke bina no-op; newsletter sirf consent record hota hai, bhejna OFF.
- Payment: site par saaf likha hai online payment abhi nahi liya jata — gateway live hue bina "pay online" kahin nahi dikhega.
- Social links: profiles bane bina footer me koi link nahi (dead link kabhi nahi).
- Marketing messages (WA/email): opt-in bina **kabhi nahi** — privacy vaada site par live hai.

---

*Guardrails held: unofficial WhatsApp kahin plan nahi; personal number [founder's personal number — redacted] customer use me kahin nahi; fake-live daava nahi (jo missing hai wo MISSING likha hai); prices/sizes is report me koi naye nahi; koi build/deploy nahi — plan pehle, founder haan ke baad build. Skills consulted: ecommerce_uiux (storefront trust/share), web_quality_audit (CSP/measurement honesty).*
