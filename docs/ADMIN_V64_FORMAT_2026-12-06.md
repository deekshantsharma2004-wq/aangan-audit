# Aangan Admin — Dashboard V64 Format Round (2026-12-06)

**Status: SKETCH ROUND COMPLETE — founder pick pending. No build, no deploy in this round.**
Founder order (2026-12-06, Website Development System chat): code.xr ke Dashboard V64 format (clean light look) ko samajhkar Aangan Admin ke liye CUSTOMIZE karke lagana hai. Copy nahi, kharidna nahi (₹230 paid hai — kharidna NAHI). Is report me: (1) V64 format study, (2) Aangan mapping, (3) current admin gap table, (4) 3 sketch options ke screenshots, (5) build plan with backend-audit admin findings folded in, (6) founder decisions.

Evidence: sketches `admin-v64-2026-12-06/mockups/` (3 HTML, self-contained, Aangan tokens + real fonts), screenshots `admin-v64-2026-12-06/screenshots/` (6 PNG — har option desktop 1280 + phone 393, Playwright-rendered, overflow 0 / broken images 0 / page errors 0 measured, own-eyes checked). Live site untouched.

---

## 1. V64 format study — kya liya, kya chhoda, kyun

Source: free preview https://codexrui.com/components/dashboard-v64 ("Spectra" — four-colour finance & sales dashboard; text of preview page read 2026-12-06; interactive component itself text-fetch se render nahi hota, format description + founder brief se study kiya).

**V64 format ke core elements (study):**
- 14-page dashboard shell sharing one set of records: Dashboard, Deals, Schedule, Messages, Invoices, Contacts, Savings, Settings, Activity, Manage, Program, Account, Reports, Help.
- Collapsible sidebar + top bar, ⌘K search across every record.
- Stat tiles that each own a colour; four palettes switching with a liquid reveal; dark/light.
- 12+ charts: sales pipeline, monthly sales vs target, top clients, team quota leaderboard, lead sources, spending-by-category donut, drag-and-drop deals board (won deal drafts its own invoice), CSV export.
- Clean light look (founder ko yahi pasand aaya).

**Kya liya (Aangan ke liye fit):**
1. **Shell pattern** — collapsible sidebar + top bar + global search (⌘K). Current admin me pill-nav hai, search nahi; shell pattern se 11 sections hamesha ek tap par rahenge, phone par nav horizontal scroll me badal jayega.
2. **Stat tiles with own accent colour** — har KPI tile ko Aangan palette ka ek accent (green / terra / gold-dark / terra-dark). "Four-colour" idea Aangan ke locked palette ke andar hi chalega — bahar ke colours nahi.
3. **Clean light look** — cream background (#FAF1E1) par paper-white cards, soft shadow, 24px radius. Current admin dark-green body par hai; founder ko light look pasand hai, isliye teeno sketches light hain (dark sirf sidebar/accents me).
4. **Charts as first-class cards** — sales-by-space bar chart (Balcony/Desk/Living Room/Gifting), baad me orders-per-day line, category donut. Charts sirf real data se — abhi 0 orders hain, isliye sketches me honest empty state hai ("No orders yet — bars appear with real sales").
5. **One record set, many views** — V64 ka "14 pages share one set of records" Aangan me pehle se sach hai (ek hi DB, ek hi admin API). Sketch shell usi par baithta hai.

**Kya chhoda (Aangan ke liye fit nahi, wajah ke saath):**
1. **React component itself / uska code** — kharidna banned (founder order), copy bhi nahi. Format samjha, apna vanilla-JS shell banega (current stack vanilla hai; React laane se poora admin dobara likhna padega, koi fayda nahi).
2. **4 palettes + liquid-reveal switcher** — Aangan brand colours locked hain (cream/earthy). Palette switcher brand ko todta hai. Chhoda.
3. **Dark/light toggle** — founder ko light look pasand hai; admin ek hi light theme rakhega (sidebar dark-green accent ke saath). Dark mode baad me chaaho to alag decision.
4. **Deals board / pipeline / leaderboard / quota** — ye sales-team CRM concepts hain; Aangan ek-owner shop hai, deals pipeline nahi hai. Chhoda.
5. **Savings / Program / Schedule / Messages pages** — Aangan me inka koi kaam nahi (WhatsApp section pehle se hai, messages wahi handle karta hai). Chhoda.
6. **"Top clients" / leaderboard ranking** — fake "bestseller" rule ke khilaf ja sakta hai; Reports me sirf real sales counts dikhenge, ranking label bina sales data ke nahi. (Jab real orders aayenge, "most ordered" real count ke saath dikh sakta hai — founder decision.)

**Partial fit verdict:** V64 ka *shell + stat tiles + charts + light look* Aangan ke liye perfect fit hai; uske *finance/CRM pages, palettes aur React code* fit nahi. Isiliye format liya, product nahi.

---

## 2. Aangan mapping — V64 page → Aangan Admin

| V64 page | Aangan Admin equivalent | Status today |
|---|---|---|
| Dashboard (home) | Dashboard home — aaj ke orders, collected, pending payments, low-stock pots, needs-attention | Hai (KPI panels), par no charts/search; 15 sequential queries (slow) |
| Invoices | Orders (billing list + order detail: items, QC gate, dispatch, refund) | Hai — full flow maujud |
| Contacts | Customers (list, search, detail, CSV) | Hai |
| Reports | **Naya** — sales by space (Balcony/Desk/Living Room/Gifting), sales by category, orders per day, top pots (real counts only) | **Nahi hai** — naya endpoint + charts lagega |
| Manage | Catalogue & Inventory (88 pots, prices, stock, images) + Settings | Hai |
| Activity | Audit Log | Hai |
| Settings | Settings (site settings, config versions, pause switches) | Hai |
| Messages | WhatsApp (message jobs, failures, queue) | Hai |
| Help | Support Tickets (customer tickets) | Hai |
| Deals / Schedule / Savings / Program / Account | — | Aangan me nahi chahiye (chhoda) |
| (Aangan-only) | Points & Offers, Announcements, Creators | Hai — V64 me equivalent nahi, rakhenge |

Founder-approved mapping (brief se) wahi rakha hai: Dashboard home → aaj ke orders + low-stock + pending payments; Invoices → orders/billing; Contacts → customers; Reports → sales by space/category + top pots (real data only); Manage → products (88) + settings.

---

## 3. Current admin — gap table

Current admin: `admin.html` + `assets/admin.js` (751 lines, vanilla JS), dark-green (#16382A) body "Deep Green Courtyard", pill-button nav (11 sections), 21 API handlers (`api-handlers/v2/admin/*`), role-gated (`deny()`), fail-closed `ADMIN_ENABLED==='true'` gate, sessionStorage token (12h), audit log. Data sab real rows se (`lib/adminOps.js`, 973 lines).

| # | Area | Aaj kya hai | Gap (V64-format target ke hisaab se) | Severity |
|---|---|---|---|---|
| G1 | Shell | Pill nav, dark body, no sidebar/topbar | Collapsible sidebar + top bar + light look chahiye (founder pick) | HIGH (look) |
| G2 | Search | Sirf section-wise search (orders/customers) | Global ⌘K search (orders, pots, customers ek jagah) missing | MED |
| G3 | Charts | Ek bhi chart nahi | Sales-by-space / orders-per-day / category charts missing; Reports section hi nahi | HIGH (feature) |
| G4 | Boot | Bare "Loading…" (Frontend audit FE-18) | Skeleton/loading state chahiye | LOW |
| G5 | Dashboard speed | 15 sequential queries (Backend audit M-20) — Neon RTT ×15 | Promise.all / single aggregated query | MED |
| G6 | Admin creation | **Production me admin banane ka raasta hi nahi** (Backend audit M-1, launch blocker) — `scripts/create-admin.js` ko local DATABASE_URL chahiye; setup-once delete ho chuka (a80df02) | Founder ke liye secure step tay karna hai (options §6 me) | **HIGH (launch blocker)** |
| G7 | SKU leak | Public product API `setComponents` me `sku:'AAN-3083A'` bhejta hai (M-29) | Public payload se SKU strip; admin ke andar SKU theek hai (ops ke liye) | MED |
| G8 | CSV export | Har admin role (auditor_readonly bhi) saare customer phones export kar sakta hai + formula injection (M-9) | Role-gate + formula-escape | MED |
| G9 | 2FA | Admin 2FA nahi (known future step, launch blocker tracked) | 2FA setup flow (founder step) | MED |
| G10 | `admin/overview` | Dusra dashboard endpoint, 6 sequential queries + silent catch, unaudited (A-5) | Audit + ya to merge ya delete | LOW |
| G11 | Mutations | `adjustStock/adjustPoints` idempotent nahi — double-POST = double apply | Idempotency key | MED |
| G12 | Uploads | `admin_uploads` bina auth serve (QC evidence public risk), images base64 TEXT in DB (M-30) | Public flag + auth-gate QC; object storage future | MED |
| G13 | Email unique | `admin_users.email` case-sensitive (`A@x`+`a@x` = do admins) | Lowercase unique index | LOW |
| G14 | Dead control | Product-level `image_approval` storefront padhta hi nahi (asli gate per-image officer_status) | Control hatao ya wire karo | LOW |
| G15 | Settings data | Seller/grievance/GSTIN settings khaali (Frontend audit F-17/F-20) — code ready, data founder step | Founder details bharne par footer links live | LOW (data-only) |

**Jo pehle se mazboot hai (rakhenge):** server-side repricing, parameterized SQL, transactions/idempotency (orders), hashed sessions, fail-closed admin gate (21 handlers authenticate-first, grep-verified), role `deny()` mutations par, honest payment states (paid sirf named-admin verify ya signed webhook), COD-off, audit log har mutation par.

---

## 4. Teen sketch options — founder pick karega

Teeno sketches: Aangan locked palette (cream #FAF1E1, paper #FFFDF8, green #16382A, terra #B8542F, gold #B08D4C hairlines only), Fraunces headings + Inter body (site ke hi fonts), real 88-pot photos (Sarson Jodi ₹750, Haldi Pebble ₹600, Little Hearts ₹450, Ember Handi ₹900, Firozi Surahi ₹600 — catalogue se verified naam/daam), KPI numbers aaj ke sachche 0 (0 orders), low-stock counts **"Sample" label ke saath**, chart honest empty state, koi "bestseller" nahi, SKU dashboard par nahi (naam + size dikhaya), English only. Animations build me 150–300ms (sketch static hai).

### Option A — "Courtyard Sidebar" (V64 format ke sabse kareeb)
- Deep-green collapsible sidebar (brand + 11 sections + owner foot + collapse button), top bar me ⌘K search + owner/role.
- 4 KPI stat tiles, har tile ka apna accent colour (green/terra/gold-dark/terra-dark — V64 ka "each tile owns a colour" Aangan palette ke andar).
- Sales-by-space chart card + Low-stock pots card (real photos) side-by-side; Recent orders table.
- Phone: sidebar top bar + horizontal nav chips ban jata hai; KPI 2×2; sab stacked.
- Screenshots: `screenshots/option-a-desktop.png`, `screenshots/option-a-phone.png`
- Character: sabse "dashboard jaisa", laptop par sabse saaf. **Recommendation: A** (V64 format ka asal fayda — sidebar shell — yahi deta hai; phone par bhi saaf hai).

### Option B — "Paper Ledger" (top-bar only, editorial)
- Sidebar nahi. Upar brand row + search, neeche underline tabs (gold hairline active), ek KPI band (4 numbers ek paper strip me), "Needs attention" list + Low-stock side-by-side, full-width chart, orders table.
- Phone: tabs scroll, KPI band 2×2, sab stacked.
- Screenshots: `screenshots/option-b-desktop.png`, `screenshots/option-b-phone.png`
- Character: sabse halka/simple, ledger jaisa shaant. Kam "app" feel, zyada "register" feel.

### Option C — "Saathi Companion" (sidebar + right rail)
- Light (paper) sidebar, top bar search, main column (3 KPI + chart + orders), right rail: Saathi card (arch-framed mascot, locked asset `img/mascot/idle.webp`), "Needs attention" checklist, Low-stock mini list.
- Phone: rail upar aa jata hai (Saathi card pehle), phir main.
- Screenshots: `screenshots/option-c-desktop.png`, `screenshots/option-c-phone.png`
- Character: sabse zyada Aangan-brand feel (Saathi admin me bhi saath), operations-first (attention list hamesha dikhta hai). Rail ki wajah se main column thoda sankra.

**Meri recommendation: Option A** — founder ko V64 ka sidebar shell pasand aaya tha, A wahi deta hai Aangan colours me; B usse halka hai par shell ka fayda kam; C ka Saathi rail baad me A me bhi joda ja sakta hai (dashboard card ke roop me) agar founder chahe.

Sketch notes (build me theek honge): B ke tabs desktop par right side cut hote hain (scrollable hai — build me wrap/scroll-fade lagega); C me "Catalogue & Inventory" sidebar me 2 line me wrap hota hai (build me label chhota ya sidebar thoda chauda); phone par orders table andar scroll hota hai (page overflow 0 measured).

---

## 5. Build plan (founder pick ke baad — is round me build NAHI)

**Stack decision:** vanilla JS hi rahega (current `admin.js` pattern) — React nahi. Naya shell `admin.html` + `assets/admin.js` rewrite (sections ke render functions zyadaatar reuse honge; sirf shell + dashboard + reports naye). Charts: halki SVG charts haath se (koi library nahi — site ka pattern bhi yahi hai; bundle zero badhega) ya ek chhoti verified chart lib — build round me decide, default haath-SVG.

**Steps (pick ke baad):**
1. **Shell build** — sidebar/topbar/search (⌘K palette: orders/pots/customers search — existing list endpoints par), light theme tokens (site ke `--bg/--paper/--green/--terra` reuse), phone nav, skeleton loading (FE-18 fix), 150–300ms transitions, reduced-motion guard.
2. **Dashboard rebuild** — KPI tiles + needs-attention + low-stock (real photos) + recent orders, existing `/api/v2/admin/dashboard` data par; saath me **M-20 fix** (15 sequential → Promise.all/aggregated).
3. **Reports (naya)** — naya endpoint `GET /api/v2/admin/reports`: sales by space, sales by category, orders per day (30d), top pots by real order count (label "Most ordered", count ke saath — sirf jab data ho). Charts SVG. 0 orders = honest empty states.
4. **Backend-audit admin findings fold-in (isi build round me):**
   - M-29: public product payload se SKU strip (+ diagram URLs se model ref).
   - M-9: CSV export role-gate (owner/finance only) + formula-injection escape.
   - G11: `adjustStock/adjustPoints` idempotency.
   - G10: `admin/overview` audit → dashboard me merge ya delete.
   - G12: `admin_uploads` public flag; QC uploads auth ke peeche.
   - G13: `admin_users.email` lowercase unique.
   - G14: dead `image_approval` control hatao/wire karo.
5. **Tests + independent check** — existing test suite (unit 24 + backend 216) fresh run, Phone Visual Auditor measured gate (360/393/430 + desktop), builder ≠ checker.
6. **Deploy** — sirf founder haan par, existing V2 link par, single deployer.

**Kitna kaam (andaaz):** shell+dashboard = 1 build round; reports = usi round me ya agla chhota round; audit fixes = usi round me fold. Sab local pehle, deploy haan par.

---

## 6. Founder decisions (is report ke baad)

1. **Sketch pick: A / B / C?** (Recommendation: A. C ka Saathi rail A me card ke roop me jodna hai to wo bhi bol do.)
2. **Admin creation secure step (M-1, launch blocker) — khud implement nahi kiya, options:**
   - (a) One-time secret-gated route dobara (setup-once jaisa, CRON_SECRET se, admin banakar turant delete) — sabse tez, pehle proven pattern.
   - (b) Neon console se founder khud SQL chalaye (Muse exact SQL dega, password hash Muse banakar dega — password founder khud tay karega, chat me kabhi nahi).
   - (c) Vercel env `ADMIN_SETUP_*` + script (audit me noted) — env vars founder set karega.
   - Teeno me password chat me kabhi nahi aayega. **Recommendation: (a)** — proven hai, 5 minute ka kaam, route baad me delete.
3. **Admin 2FA** — launch se pehle chahiye ya baad me? (Audit: launch blocker tracked. Recommendation: admin creation ke saath hi.)
4. **Reports me "Most ordered" label** — real count ke saath dikhana hai ya bilkul nahi? (Sales data aane ke baad hi dikhega, abhi empty state.)
5. **Seller/grievance/GSTIN details** — Settings me bharne ke liye founder details dega (footer links usi se live honge).

---

*Guardrails held in this round: V64 kharida/copy nahi (format study only, preview page text read 2026-12-06); brand colours locked (site tokens se liye); sirf asal 88-pot photos (catalogue.json se verified naam/daam/size); fake numbers nahi (KPI sachche 0, low-stock counts "Sample" labelled); "bestseller" kahin nahi; SKU sketches me nahi; deploy nahi; build nahi — sirf study + gap + sketches + plan.*
