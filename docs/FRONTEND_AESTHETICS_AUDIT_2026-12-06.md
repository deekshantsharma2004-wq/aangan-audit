# Aangan — Full Frontend + Aesthetics Audit (LIST FIRST) — 2026-12-06

**Founder order (2026-12-06 18:40 IST):** parallel expert team — frontend + aesthetics + looks + animation/transitions + UI/UX. Har section, har part audit; kahan kya galat hai, kya fix karna chahiye, errors. **Pehle LIST, phir kaam.** Is round me koi code change/deploy NAHI hua.

**Updates folded in:** (1) Founder laptop screenshot 18:47 IST — desktop hero "worst in laptop also" = TOP item. (2) Rule broadcast 2026-12-06 — 6 naye permanent rules + shadow grounding. (3) Founder 19:26 IST — frontend direction pasand aayi (usi direction me sudhaar), data independent (Neon alag DB), legal side shamil.

**Builds audited:**
- **Live:** https://aangan-store-v2.vercel.app (older build, pre-cute-motion; catalog API 500 — Neon not connected, KNOWN)
- **Local:** cute+motion build HEAD `f82f58d` at http://127.0.0.1:4199 (seeded DB, 88 products, 511 images)

**Team (5 expert roles + coordinator):** Frontend · Aesthetics/Looks · Motion/Animation · UI/UX · QA/Error Hunter · Legal+Data (coordinator). Raw findings: FE 27 + AE 26 + MO 22 + UX 25 + QA 15 + Legal/Data 6 = **121**. Dedup ke baad consolidated list neeche hai (~85 unique items; har item par expert IDs cross-referenced hain).

**Method + honest limits:**
- Playwright (360/393/430 + desktop 1280/1440/1920), measured (overflow, tap targets, CLS, LCP, computed styles), own-eyes screenshots (~700 shots in `frontend-audit-2026-12-06/screenshots-live/` + `screenshots-local/`).
- **Live browser limit (UNVERIFIED):** is VM se Chromium live site tak nahi pahunch paya (egress proxy CONNECT refused — teeno experts ko same wall mila). Live evidence = founder ka laptop screenshot + curl/API/text-fetch + route-interception measurements + live CSS/JS asset diff. Live browser sweep Neon connect + deploy ke baad dobara chalana hoga.
- Local server coordinator ne `AANGAN_STOCK_MODE=counted` env ke saath chalaya tha — QA-01 (OUT_OF_STOCK) usi ka artifact nikla, product bug nahi (neeche §6 me saboot ke saath corrected).

**Identity lock respected:** koi suggestion colours/fonts/layout/Saathi character nahi badalta. Jahan design decision chahiye (desktop hero composition), item "FOUNDER SKETCH PICK" marked hai — design-first workflow lagega.

---

## 1. TOP PRIORITIZED FIX LIST (deduped, severity order)

### 🔴 HIGH — pehle ye

**F-01 · Desktop hero dead space — founder complaint CONFIRMED (live + local dono) [DESKTOP]**
- Kya galat: hero 1132×436px me **44.5% khaali** (grid hit-test), Saathi bade khaali arch me akela, "live?" widow line, **hero ke andar koi CTA nahi**, trust strip y=1310px par, pehla product 1470px par. Motion bhi dead: 5px bob = arch height ka 1.25% (desktop par invisible); hero-pot settle/scrub code DEAD hai (`.hero-pot img` markup me hai hi nahi).
- Saboot: founder screenshot `screenshots-live/founder-laptop-hero-before.png` + FE/AE/MO/UX/QA paanchon experts ke measured shots (1280/1440/1920).
- Cute-motion me fix? **NAHI** — motion round ne hero composition chhua hi nahi; live CSS hero rules local se identical.
- Fix: desktop-only hero recomposition (identity ke andar): CTAs hero me, arch 93%→~80%, headline max-width, price/trust anchor fold ke upar; motion side: leaves sway, Saathi wave-once, bob amplitude scale. **FOUNDER SKETCH PICK lagega** (design-first: 3 options → founder pick → build). Phone hero untouched jahan sahi hai.
- IDs: FE-03, AE-H1, UX-H1, QA-04, MO-01 · Frame: First Impression + Device-Specific

**F-02 · Systemic CLS — layout hilta hai (budget 0.1, naapa 0.54–1.13)**
- Kya galat: JS unreserved containers me render karta hai (`#page` 45→678px); skeleton cards 314px vs real 466px (slow API par CLS 0.776); finder 483px block collapse; images bina width/height.
- Saboot: layout-shift sources measured — cart@393 0.80, finder@430 1.13, shop@1280 0.54, live shop 0.84.
- Cute-motion me fix? **NAHI.**
- Fix: containers ko final height reserve karo, skeleton = real card height, har img width/height, finder results min-height.
- IDs: FE-02, FE-13, FE-14 · Frame: Scroll Experience

**F-03 · Product-card checkerboard — photo-tone chaos**
- Kya galat: 88 baked photo backgrounds warm/cool checkerboard banate hain, photo-rectangle edges dikhte hain (shop + featured). Live par aur bura (flat frame, 12% padding). Height spread local me fix hua (145→0px), tones nahi.
- Fix: card photo treatment ek system (consistent frame/tone handling bina pot crop kiye — pot kabhi crop nahi rule).
- IDs: AE-H2 · Frame: First Impression

**F-04 · Shadow grounding fails on product cards (founder design rule 2026-12-06)**
- Kya galat: photo ki apni shadow + CSS ellipse photo-rectangle ke neeche = **double shadow, floating pots**. Grounding table: tiles/gallery/hero ✅, cards ❌, thumbs ⚠️, real-homes strip UNVERIFIED. Motion angle: bob/hover par shadow detach hota hai (MO-11, LOW).
- Fix: cards par ek hi soft contact shadow, ek directional light, pot surface par baitha lage; bob ke saath shadow opposite-phase sync.
- IDs: AE-H3, MO-11 · Frame: Client-Readiness

**F-05 · 1920px side voids — site narrow column lagti hai [DESKTOP]**
- Kya galat: 1180px cap → 1920 par ~370px dead cream har side; wahi 4-col grid; desktop motion scale-blind.
- Fix: ≥1600px viewport par cap 1320px; desktop grid/typography scale steps.
- IDs: FE-12, AE-H4, MO-10, UX-M9 · Frame: Device-Specific

**F-06 · LCP over budget (local clean: product@430 4516ms, product@393 3700ms, home@1280 3108ms)**
- Root causes cluster: no responsive images (950px sources in 173–265px slots), ~398KB woff2 (Hindi font English-only site par), animation libs har page par (~53KB gz, 404/track par bhi), catalog API 257KB JSON, product diagrams PNG (176 files, 7.6MB), product page 17 JS requests.
- Fix: srcset/responsive images, font subsetting, per-page JS, diagrams webp, API payload trim.
- IDs: FE-04, FE-07, FE-08, FE-09, FE-15, FE-20, FE-25 · Frame: First Impression + Client-Readiness

**F-07 · Shop filter chrome products ko daba deta hai**
- Kya galat: 3 stacked chip rows pehli screen kha jati hain; filters mid-word cut; products fold ke bahut neeche (cute-motion report ka H-5 bhi yahi tha: pehli row fold se 21–229px neeche).
- Fix: intro/chip restructure (founder decision — cute-motion round se pending H-5).
- IDs: AE-H5, UX-M1 · Frame: Scroll Experience

**F-08 · Space tiles: 45% blank cream panel [DESKTOP-first]**
- Kya galat: har tile ka 45% hissa khaali ivory + ek shabd. Benchmark (founder reference) me photo-filled tiles hain.
- Fix: desktop par panel 32% + supporting line; phone par MED.
- IDs: AE-H6 · Frame: First Impression

**F-09 · Live site par cute-motion hai hi nahi (deploy pending)**
- Kya galat: live = pre-round build — Add par sirf toast, koi button morph/bump/fly nahi; saare 22 motion items live par absent (curl-verified).
- Fix: founder haan par deploy (koi naya kaam nahi).
- IDs: MO-03, QA-15 · Frame: Client-Readiness

**F-10 · Fly-to-bag PDP par kabhi fire nahi hota (local defect)**
- Kya galat: `flyToBag` ko `.card` ancestor chahiye; PDP buttons ke paas nahi → silent no-op. Cards par verified working.
- Fix: fallback source = PDP gallery main image.
- IDs: MO-02 · Frame: State-by-State

**F-11 · Checkout payment truth buried (elderly/first-time buyer confusion)**
- Kya galat: "confirmed before dispatch" kabhi saaf nahi kehta prepaid/UPI/no-COD. Elderly user COD expect kar sakta hai ya paisa-call se darega.
- Fix: checkout par plain-words payment line (prepaid UPI/card, no COD) pehle screen par.
- IDs: UX-H4 · Frame: State-by-State

**F-12 · Gifting path dead-end**
- Kya galat: Gifting tile bare filtered grid par land karta hai — koi gifting guidance, timing, gift-note path nahi (packaging vaada kiye bina).
- Fix: gifting landing guidance block (bina gift-packaging promise ke).
- IDs: UX-H3 · Frame: First Impression

**F-13 · Live DB-down error state: honest hai par customer ko raasta nahi deta**
- Kya galat: error card honest hai (fake-live nahi ✓) par recovery action nahi; copy customer ke connection ko blame karti hai ("check your connection" — asal me hamara DB down hai). DB-down par `homes-strip` 12px interactive sliver ban jata hai.
- Fix: plain-words card + "see designs / notify me" paths; copy hamari taraf ki sachchai bole.
- IDs: UX-H2, QA-02 (KNOWN), QA-10, FE-23, FE-01 · Frame: State-by-State
- **STATUS UPDATE (2026-12-06 shaam):** Neon setup complete — live catalog ab 200 ke saath 88 products de raha hai (coordinator curl-verified: 88 products, ₹450/₹1,199). DB-down state khatam; upar wale error-UX points ab "state-by-state sudhaar" ke roop me valid hain (kal ko DB down ho to customer ko raasta mile).

### 🟠 MED — uske baad ye

**F-14 · Product sticky-buy bar last content dhakta hai (max scroll par) + size story weak — HIGH (expert severity restored by coverage check)**
- 360 par 5 elements incl. related "Add to Cart" unreachable. Dono builds me pre-existing (motion regression NAHI).
- Size story: "21 × 14 cm" bina visual scale ke (hand/coin/plant comparison nahi), "which plant fits" guidance nahi — ₹900 ke decision par returns anxiety ka #1 kaaran. Scene thumbnail plant ke saath disclosure se ladta hai quick scanner ke liye.
- Fix: page bottom padding = bar height + safe-area; size-visual (standard object ke saath / "fits 6-inch nursery pot"); ek line "Good for: money plant, snake plant…"; scene photos par caption "shown with plant — plant not included" photo ke paas hi.
- IDs: FE-05, UX-H6 · Frame: Scroll Experience

**F-15 · Safari fold: price/Add phone first screen ke neeche**
- Product page par price/CTA Safari fold (height−125) ke neeche padta hai kuch sizes par.
- IDs: FE-06 · Frame: Device-Specific

**F-16 · Mobile header: 5 unlabelled icon circles — HIGH (expert severity restored by coverage check)**
- Elderly/low-tech user guess karega; chat icon sabse ambiguous. Saathi screen par 4–5× dikhta hai (duplication).
- Fix: labels ya kam icons; Saathi appearances ghatao (element-necessity).
- IDs: UX-H5, AE-M4 · Frame: Device-Specific

**F-17 · No clickable contact channel (tel/mailto/WhatsApp)**
- Seller/grievance settings khaali → 20-Fixes 18/19 FAIL dono builds par. Code ready hai (settings bharte hi links render honge) — **data-only fix, founder/Admin step.**
- IDs: QA-03, UX-M8 · Frame: Client-Readiness

**F-18 · Announcement bar OFF nahi hota (toggle-off rule violation)**
- `bar:null` par bhi hardcoded fallback text render hota hai. Baaki toggles clean collapse hote hain; malformed settings crash nahi karte ✓.
- IDs: QA-05, FE-22 · Frame: State-by-State

**F-19 · Hardcoded prices/count — drift risk (legal)**
- Trust strip "88 / From ₹450 / Sets of 3 at ₹1,199" hardcoded HTML (API-update nahi); static legal/help prose me 6 price mentions hardcoded. Price badle (₹699 pending) to terms/help chup-chaap galat ho jayenge.
- Fix: strip API-driven; prose price-free ya config-driven.
- IDs: Legal/Data coordinator · Frame: Client-Readiness

**F-20 · Seller/grievance details published nahi (launch gate)**
- help.html khud kehta hai details "as soon as they are published" aayengi. GSTIN/grievance/seller/return address founder se pending.
- IDs: Legal/Data, QA-03 · Frame: Client-Readiness

**F-21 · Typography/spacing/radius sprawl**
- 30+ font sizes; spacing 8pt grid se bahar (10px×58 etc., tokens hone ke bawajood); radius sprawl; card text rhythm breaks; section rhythm monotonous.
- Fix: ek type scale, ek spacing system, radius tokens enforce.
- IDs: AE-M1, AE-M2, AE-M3, AE-M7 · Frame: Client-Readiness + Scroll

**F-22 · Duplicated jobs (element-necessity failures)**
- Do space-pickers, Featured rows do baar, cart nudge duplicate, "Pot only" 5 surfaces, Help duplication (cute-motion N-flags bhi yahi the — kuch remove nahi hua, founder decision chahiye).
- IDs: AE-M5 · Frame: Scroll Experience

**F-23 · Product gallery arch frame vs rectangular photo clash**
- Arch frame rectangular photo ko kaat-ta/awkward lagta hai.
- IDs: AE-M6 · Frame: Device-Specific

**F-24 · About hero = lone pot in empty grey void (AI-look)**
- Founder ka standing rule: akela gamla khaali scene me = AI look. About hero wahi hai.
- Fix: lived-in scene (v2 composite style) ya real photo treatment.
- IDs: AE-M8 · Frame: First Impression

**F-25 · Scene-tile light direction varies; finder tile tone mix**
- Har scene ki light alag direction se — ek saath dekhne par mismatch.
- IDs: AE-M9 · Frame: Client-Readiness

**F-26 · Empty states desktop void me float karte hain**
- Desktop par empty/error cards bade khaali area me akela.
- IDs: AE-M10 · Frame: State-by-State

**F-27 · Header pages ke beech badalta hai**
- Shop desktop par search absent; header inconsistent.
- IDs: AE-M11 · Frame: Device-Specific

**F-28 · Trust-strip colour emphasis muddle**
- Strip me emphasis hierarchy saaf nahi (kya pehle padhein).
- IDs: AE-M12 · Frame: First Impression

**F-29 · Motion MEDs (local build)**
- Magnetic buttons 40px overshoot, neighbours overlap (MO-04) · Reveal safety-net 2.5s me sab pre-reveal kar deta hai — scroll reveal ka matlab khatam (MO-05) · Cart FLIP reduced-motion ignore karta hai (MO-06) · Validation motion sirf checkout par (MO-07) · Press feedback cards/tiles/nav par snap (no transition) (MO-08) · Category/space chips full page navigation (MO-09).
- Frame: State-by-State + Scroll

**F-30 · UX MEDs**
- Search empty state hai par scroll-restore user ko uske paar pahuncha deta hai (UX-M2) · Cart upsell math calculator maangta hai (UX-M3) · Delivery choice PIN se pehle, clarity late (UX-M4) · Finder: no Back, no skip, progress sirf "1 of 4" (UX-M5) · OTP channel (SMS/WhatsApp) + wait time unstated — sender-live status UNVERIFIED (UX-M6) · Track: order number kho jaye to koi help nahi (UX-M7) · Newsletter/consent load, consent font 14.4px (UX-M10) · Checkout se browser Back mid-cart bina context (UX-M11).
- Frame: State-by-State

**F-31 · Frontend MEDs**
- Dead CSS ~45–50 classes (FE-10) · bade inline page scripts 13–27KB uncacheable (FE-11) · unlabelled form inputs placeholder-only (FE-16) · heading order skip shop/search (FE-17) · admin boot bare "Loading…" slow (FE-18).
- Frame: Client-Readiness

### 🟡 LOW — polish list (batch me honge)

- QA: qty cap UI 50 vs API 99 (QA-06) · typed qty edge (QA-07) · ek input 14.4px — iOS zoom risk (QA-08) · `href="#"` action links (QA-09) · static sitemap vs admin-hidden products (QA-11) · double-submit 2 POSTs (QA-12) · heavy mascot video (QA-13) · set-eligibility discoverability (QA-14).
- Motion: announcement dismiss instant (MO-13) · finder Saathi moments missing (MO-14) · footer bob off-screen chalta hai (MO-15) · copy feedback no pop (MO-16) · empty states entrance hai idle life nahi (MO-17) · stepper bounds par disable nahi (MO-18) · cursor glow idle-out nahi (MO-19) · search re-render flicker (MO-20) · skip-link `top` animate karta hai (MO-21) · infinite bobs par pause control nahi — WCAG 2.2.2 note (MO-22) · duration/easing drift edges par (MO-12).
- Frontend: dead media ~2.3MB shipped (FE-19) · TODO markers served JS comments me (rendered nahi) (FE-21) · cursor-glow 340×340 fixed div har page (FE-24) · heading wraps (FE-26) · live product console base64 font warning (FE-27).
- UX: desktop nav 43px (44 se 1px kam) (UX-L1) · announcement text live/local alag (UX-L2) · set vocabulary inconsistent — "Sets of 2" nav vs "Sets of 3" strip (UX-L3) · card size formats inconsistent (UX-L4) · wishlist discoverability (UX-L5) · 404 ke 5 dashed "+" boxes tappable lagte hain, hain nahi (UX-L6) · empty-cart ke neeche Featured confusion (UX-L7) · footer mascot overlap / tiny floating Saathi chat-button jaisa (UX-L8).
- Aesthetics LOWs (8) — detail `02-aesthetics-expert.md` me.
- Legal LOW: scene-tile alt texts me product names hardcoded (Morning Bird/Night Mandala/Gold Leaf Night) — scene image ke saath bandhe hain, acceptable, note only.

### Motion polish backlog P-01…P-18 (Update-3 addendum — existing motion, better feel; direction approved)

Motion expert §12 se (poori table wahan hai). HIGH: P-01 hero bob amplitude scale (−5px phone, −8px desktop) + ground ellipse sync. MED: P-02 headline underline draw-in + leaves sway · P-04 fly-to-bag fade last 25% · P-05 bag bump fly-arrival sync · P-16 magnetic return tween (MO-04 ke saath). LOW: P-03 add-pop check-draw · P-06 toast icon pop · P-07 qty tick direction-aware · P-08 price roll 900→450ms · P-09 cascade soften · P-10 Saathi panel exit 180ms · P-11 companion bob pause during bubble · P-12 sticky-buy house curve · P-13 menu stagger tighten · P-14 skeleton cross-fade · P-15 finder dots pop · P-17 cursor glow idle/shrink · P-18 ripple terra colour. **Not proposed (direction todte):** confetti, elastic/bounce, page transitions, nayi libraries, naye Saathi poses, checkout cute motion.

---

## 2. 5-AUDIT FRAMES (founder rule 2026-12-06)

| Frame | Top items |
|---|---|
| **1. First Impression** | F-01 desktop hero · F-03 checkerboard · F-06 LCP · F-08 tiles · F-12 gifting · F-24 About AI-look · F-28 trust strip |
| **2. Scroll Experience** | F-02 CLS · F-07 filter chrome · F-14 sticky bar · F-22 duplication · MO-05 reveal safety-net |
| **3. Device-Specific** | F-01/F-05/F-08 desktop · F-15 Safari fold · F-16 header icons · F-23 gallery arch · F-27 header inconsistency |
| **4. State-by-State** | F-10 fly-to-bag PDP · F-11 payment truth · F-13 DB-down UX · F-18 toggle-off · F-26 empty states · F-29/F-30 motion+UX states |
| **5. Client-Readiness** | F-04 shadow grounding · F-09 deploy pending · F-17 contact channels · F-19 hardcoded prices · F-20 grievance · F-21 design system sprawl |

## 3. CONNECT-READY TABLE (founder rule: kya connect → kya automatic)

| Kya connect karna hai | Kaun karega | Connect ke baad automatic |
|---|---|---|
| **Neon DATABASE_URL** (pending — browser task chal raha hai) | Founder (ek Google tap) | Shop live: 88 products, orders save, catalog 200 — setup-once route se migrate+seed ready hai |
| Vercel env: ADMIN_ENABLED + CRON_SECRET | Browser task (Neon ke saath) | Admin panel on, daily cron sweep chalega |
| Seller/grievance/GSTIN details (Admin settings) | Founder (details dena) | Footer me seller+grievance, tel:/mailto: clickable (F-17/F-20 close) |
| Payment gateway (KYC) | Founder | Prepaid checkout live (code-ready, abhi honest pending) |
| WhatsApp Meta approval | Founder (Meta/Udyam) | Order updates WhatsApp par (templates seeded hain) |
| Resend (email) | Founder (API key) | Order/newsletter emails (env-gated code ready) |
| Umami analytics ID | Founder | Cookieless analytics (hooks wired, fake ID nahi) |
| Domain + SSL | Founder (domain lena) | Vercel free SSL automatic |

**Fake-live kahin nahi mila** — jo connect nahi hai wo site par live nahi dikhta (QA + UX dono ne verify kiya).

## 4. 20-FIXES GATE (summary)

- **Local:** 17 PASS · 1 PARTIAL · 2 FAIL (tel:/mailto: — F-17, data-only).
- **Live:** 5 PASS · 2 PARTIAL · 2 FAIL · 11 UNVERIFIED (browser proxy limit).
- Detail: `05-qa-error-hunter.md` §20-Fixes.

## 5. RULE CHECKS (Update 2 + 3)

- **Internal-notes grep-gate: PASS** — rendered surface dono builds par clean (14 pages innerText). Sirf served JS comments me TODO (LOW, FE-21).
- **Real-assets-only: PASS** — koi AI/stock pot nahi; 511/511 catalog images = local real files, 0 external; composites real pot photos, background me generic pot nahi. Composite seam pixel-check Image QA ke liye UNVERIFIED.
- **Feature-toggle OFF: PARTIAL** — content blocks sahi render-gate hote hain; announcement bar OFF nahi hota (F-18); poster slots hidden-empty partials (LOW).
- **Animation-round regression: PASS** — overflow 0, tap<44 = 0, fixed elements toote nahi (FE-05 overlap pre-existing hai, motion regression nahi).
- **Shadow grounding: FAIL on cards** (F-04) — tiles/gallery/hero PASS.
- **Data independent: PASS** (catalogue/prices/orders DB se) — hardcoded strip/prose prices F-19.
- **Legal: PASS** fake-claims/COD/disclosure/size-as-printed/banned-words; **pending:** grievance details (F-20), seed-packet claim founder confirm.

## 6. QA-01 CORRECTION (coordinator-verified)

QA expert ne HIGH diya tha: "checkout dead, OUT_OF_STOCK sab products". **Ye product bug NAHI hai** — coordinator ne audit server `AANGAN_STOCK_MODE=counted` env ke saath chalaya tha (tests wala override), jisne config ke `stock_mode=vendor` ko override kar diya. Saboot: bina override wale server par order **AAN-MXBVYLPK-A7FBD046F56A** successfully bana (₹450, pickup); override wale par wahi order OUT_OF_STOCK. Production config = vendor; production env me ye override nahi hai. **Deploy se pehle ek safety check:** Vercel env me `AANGAN_STOCK_MODE` set na ho — bas. Coverage checker ne code-level par correction verify ki (`lib/config.js:20` override + seed `stock_mode=vendor` + `orders.js` vendorMode logic) — verdict: correction SAHI. Do notes: (1) proof order AAN-MXBVYLPK-A7FBD046F56A ka independent record repo me nahi hai (coordinator ke throwaway audit DB me tha) — fix round se pehle ek bina-override seeded order test dobara chalana; (2) workspace me ek doosri copy `vercel-store-v2/` bhi hai jisme ye override nahi hai — production lineage `aangan-store` hai (live styles.css 91,492 B exact match se checker ne confirm kiya).

## 7. COVERAGE MAP

| Page | FE | AE | MO | UX | QA |
|---|---|---|---|---|---|
| Home | ✓ | ✓ | ✓ | ✓ | ✓ |
| Shop (+search) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Product | ✓ | ✓ | ✓ | ✓ | ✓ |
| Cart (+checkout form) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Account | ✓ | ✓ | ✓ | ✓ | ✓ |
| Finder | ✓ | ✓ | ✓ | ✓ | ✓ |
| About (story) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Track | ✓ | ✓ | ✓ | ✓ | ✓ |
| Help/Shipping/Returns/Privacy/Terms | ✓ | ✓ | — | ✓ | ✓ |
| 404 (+bogus URL) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Admin (login/boot) | ✓ | — | — | — | ✓ (gates) |

Sizes: 360/393/430 + 1280/1440/1920 (desktop barabar weight, founder update ke baad).

## 8. FOUNDER DECISIONS (fix round se pehle)

1. **Deploy haan?** — cute-motion build local ready hai; F-09 usi se close hoga. (Neon connect ke saath ek hi deploy behtar.)
2. **Desktop hero sketch pick** — F-01 ke liye 3 options banenge, founder pick karega (design-first).
3. **Shop pehli-row restructure (F-07 / purana H-5)** — intro/chips ka naya order.
4. **Duplication removals (F-22 / N-flags)** — do space-pickers, Featured do baar, "Pot only" 5 surfaces: kya hate?
5. **Seller/grievance/GSTIN details** (F-17/F-20) — details do, footer live ho jayega.
6. **Seed-packet claim** — asal me jata hai ya claim hate?
7. **₹699 pricing** (purana pending) — F-19 ke saath judega (hardcoded prices pehle API-driven honge).

## 9. UNVERIFIED (saaf list)

- Live site ka browser sweep (proxy limit) — Neon + deploy ke baad dobara.
- Order-success screen + mobile menu open-state (koi real order audit me nahi dala gaya; local test order coordinator ne API se dala — UI success screen UNVERIFIED).
- OTP sender-live status (UX-M6) — customer side se verify nahi hua.
- Real-homes strip shadow grounding; composite seam pixel-identity (Image QA).
- Asli iPhone Safari fold — Chromium se naapa gaya; founder phone check deploy ke baad.
- Tracking sprout / tap-ripple / shelf-settle runtime (code verified, trigger UNVERIFIED).

## 10. EXPERT REPORTS (raw)

- [01-frontend-expert.md](sandbox://workspace/terracotta-pots/frontend-audit-2026-12-06/experts/01-frontend-expert.md) — 27 findings (HIGH 4 · MED 11 · LOW 12)
- [02-aesthetics-expert.md](sandbox://workspace/terracotta-pots/frontend-audit-2026-12-06/experts/02-aesthetics-expert.md) — 26 findings (HIGH 6 · MED 12 · LOW 8)
- [03-motion-expert.md](sandbox://workspace/terracotta-pots/frontend-audit-2026-12-06/experts/03-motion-expert.md) — 22 findings (HIGH 3 · MED 7 · LOW 12) + 22-item motion map verdict (PASS 11 · PARTIAL 9)
- [04-uiux-expert.md](sandbox://workspace/terracotta-pots/frontend-audit-2026-12-06/experts/04-uiux-expert.md) — 25 findings (HIGH 6 · MED 11 · LOW 8)
- [05-qa-error-hunter.md](sandbox://workspace/terracotta-pots/frontend-audit-2026-12-06/experts/05-qa-error-hunter.md) — 15 findings + 20-Fixes tables + raw JSONs
- [06-legal-data-coordinator.md](sandbox://workspace/terracotta-pots/frontend-audit-2026-12-06/experts/06-legal-data-coordinator.md) — legal + data-separation
- Screenshots: `frontend-audit-2026-12-06/screenshots-live/` + `screenshots-local/` (~700 files; founder evidence `founder-laptop-hero-before.png`)

*List-first round complete. Koi code change nahi, koi deploy nahi. Fix round founder ki haan ke baad.*

**Coverage check (independent): PASS-WITH-FIXES** — [COVERAGE_CHECK.md](sandbox://workspace/terracotta-pots/frontend-audit-2026-12-06/COVERAGE_CHECK.md). 5 gap groups mile the (FE-01 ID untraced, P-01…P-18 absent, legal LOW absent, UX-H5/H6 silent downgrades, UX-H6 size-story loss) — saare is report me fix kar diye gaye hain (coverage-check ke baad coordinator edit). HIGH+MED tick: FE 14/15, AE 18/18, MO 10/10, UX 17/17, QA 5/5, Legal 2/2. Screenshots: local 551 + live 225.

**Neon status (2026-12-06 shaam):** setup complete — live catalog 200, 88 products (coordinator curl-verified). Audit ke dauraan live DB-down tha; F-13 me status update laga hai. Live browser sweep ab bhi proxy-limit ki wajah se UNVERIFIED hai — deploy ke baad dobara chalana.
