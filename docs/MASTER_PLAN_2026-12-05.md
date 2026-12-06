# AANGAN — Master Plan (2026-12-05)

**Founder order (2026-12-05 02:05 IST):** "पूरी अच्छे से एक बार डिज़ाइन कर लो, मैपिंग कर लो, समझ लो अच्छे से स्टडी कर लो — क्या बनाना है, क्यों बनाना है, कैसे बनाना है — पूरे QA वेरिफिकेशन रखो, पूरा प्लान करो अच्छे से, उसके बाद बिल्ड करो फेजेस बाय फेजेस। गलत-गलत बना के वेस्ट कर रहे हो।"

**Ye file BUILD nahi hai. Ye PLAN hai.** Is plan par founder ki haan ke baad hi phase-by-phase build shuru hoga. Is round me production par kuch nahi laga, koi deploy nahi hua.

**Live site (abhi):** https://aangan-store-v2.vercel.app — Vercel project `aangan-store-v2`, deploy `dpl_C58NiSkr5KT8PTR3eeF7yHNM45yp`, commit `dee1610` (premium frontend LIVE).
**Local repo:** `~/workspace/terracotta-pots/aangan-store/` — HEAD `f229039` (Measured Visual Gate fixes) local hai, deploy nahi hua.
**#1 launch blocker:** Neon `DATABASE_URL` nahi hai — live shop khaali hai, orders server par save nahi hote.

---

## Rules jaari (har phase me, bina bole lagu)

- Sirf 88 asli pots — unke real photos. Koi AI-invented pot, stock pot, lookalike kabhi nahi. Mockup me pot chahiye to 88 ki asal photo.
- Price jaari: ₹450 base (tiers 450/500/525/600/750/900 data me), sets ₹1,199 / ₹1,599 / ₹1,999. ₹699 saver-ladder founder approval pending hai — apply nahi hua. RULE_BOOK ka purana ₹300 conflict recorded hai, live config ₹450 hi chal raha hai.
- Fake kuch nahi — no fake discount / review / rating / stock / countdown / urgency / "bestseller".
- Mascot LOCKED — character nahi badalna. Checkout par bilkul shaant. Price/CTA zone me shor nahi.
- Site English-only (customer surface). Chat founder ke saath uski bhasha me.
- Pot-only — plant / soil / saucer / stand included nahi. Jahan pot dikhe, wahan ye line.
- 8 spaces hi: Living Room, Balcony, Bedroom, Desk, Shelf, Dining, Gifting, Bathroom. "Garden" banned.
- "handmade" banned. Jaipur mention banned (customer copy me).
- Tagline: "Apna Aangan, Apni Mitti".
- Deploy sirf existing V2 link par, naya link/project nahi. Deploy sirf founder haan par. Single deployer.
- No model number / SKU customer ko. No text on pot image.

---

## 1. STUDY — ab tak kya bana, kya sahi, kya galat

### 1.1 Kya bana hai (saboot ke saath)

| Cheez | State | Saboot |
|---|---|---|
| Full-stack store (15 pages) | Bana hai, local DB par proven | `aangan-store/` 706 files; pages: index, shop, product, cart, finder, track, account, help, about, terms, privacy, shipping, returns, admin, 404 |
| Backend (orders, points, admin, OTP, coupons) | 215/215 PASS (local Postgres par) | USER_TEST_REBUILD_2026-12-05; pichle rounds me bhi 215/215 |
| Unit tests | 23/23 PASS fresh | BENCHMARK_PLACEMENT_AUDIT + ANIMATION_PREMIUM |
| Premium frontend round | LIVE (dee1610) | DEPLOY_V2_PREMIUM_2026-12-05: home 200, SHA match, catalog 500 = Neon gate |
| Benchmark placement audit | 12 deviations, 11 fix, LIVE | BENCHMARK_PLACEMENT_AUDIT §3–4, measured numbers ke saath |
| Measured Visual Gate (f229039) | Local, deploy pending | 18 page-views (6 pages × 360/393/430), gate (a)–(f) PASS, partials saaf likhe |
| Independent user-test | **8.8/10**, 2 HIGH defects | USER_TEST_REBUILD_2026-12-05 (R21 = 8.9 tha) |
| Asal order flow (local) | Proven end-to-end | Order `AAN-MX9E435W-25433455D76D` ₹1,199, 30 points settled, ticket bana |
| Animation premium | GSAP+Lenis ~53KB gzip, checker PASS | ANIMATION_PREMIUM_2026-12-05, Critical/High = 0 (us round me) |

### 1.2 Kya SAHI hai (proven, dobara mat todo)

- Fake kuch nahi — MRP = price, koi fake review/discount/urgency nahi (user-test ne confirm kiya).
- Sirf asli 88 pots dikhe — koi AI/stock pot nahi.
- Pot-only line har jagah (home/shop/product/cart/footer).
- Price math sahi: sets 1199/1599/1999, savings 151/201/251, shipping ₹59/₹149 consistent.
- Cart/checkout par mascot shaant/hidden.
- Reduced-motion = final state, no-JS par content dikhta hai, offline graceful error.
- Security: OTP atomic consume, upload whole-file check, fileRef allowlist, price cap ₹10,000 (R17 fix round).
- Header Fresh B (Kiln Arch) sab 14 pages par, 3-col footer.
- Hero: pot frame-1 visible, motion 0.65s (<800ms).

### 1.3 Kya GALAT hai (founder complaints + measured defects)

**Founder ki shikayatein (is order ki jad):**
1. Hero fold — headline Safari bar ke neeche kat rahi thi. (dee1610 me CTA 954→841 hua; f229039 me Safari fold ke andar 613/636/632 — lekin f229039 deploy nahi hua, live par abhi dee1610 hai, isliye founder ko live par abhi bhi kat sakta hai.)
2. Header — irritate karta tha. (Fresh B laga, header 63/77→57/61 hua; final pick founder pending.)
3. Generic feel — "poora complete frontend generic hai" (2026-12-05 correction). Premium round hua, lekin photo backgrounds mix (D6) aur space tiles me real place context nahi (D2) abhi bhi generic feel ki wajah hain.
4. Spacing — har jagah alag gap. (f229039 me spacing tokens --sp-1..8 + 8pt grid snap — local hai, live nahi.)

**User-test 8.8 ke 2 HIGH defects (launch se pehle fix zaroori):**
- **H1: Desktop par Saathi invisible** — laptop home par floating mascot hidden, header me mascot circle bhi nahi. Laptop customer Saathi dhoondh hi nahi sakta.
- **H2: Admin dark-on-dark contrast** — login heading, Sign out, Orders table, Catalogue table lagbhag unreadable. Owner roz yahi dekhega.

**7 MEDIUM defects:**
- M3 mascot phone shop par card ka size text dhakta hai
- M4 admin Orders table phone par kata hua
- M5 hero ki pehli price ₹900 hai; ₹450 sirf 38/88 par — positioning founder decision (site jhooth nahi bolti)
- M6 soft-404 (`/p/<bad>` HTTP 200 deta hai)
- M7 duplicate Product JSON-LD (2 blocks)
- M8 collection pages ke 8 duplicate titles (JS generic bana deta hai)
- M9 cart qty tamper (localStorage 500 → UI 500, server paisa safe hai)

**Live launch blockers (code se bahar):**
- Neon `DATABASE_URL` nahi — live shop khaali, catalog API 500.
- Asal iPhone Safari test nahi hua (sab Chromium emulation).
- Photo pipeline: 66 products ke paas 1–4 photos (22 ke paas 5–7); backgrounds mix.
- Founder decisions pending: ₹699 pricing, 67 product names, mascot saucer, seed-packet claim, header final pick, GitHub repo, CRON_SECRET, legal details (GSTIN/grievance/seller), WhatsApp number.

**Study ka nishkarsh:** Backend majboot hai. Frontend premium direction me gaya hai lekin (a) gate fixes live nahi hain, (b) 2 HIGH defects khule hain, (c) photos generic feel ki sabse badi bachi wajah hain, (d) bina Neon ke site bech hi nahi sakti. Isiliye ab "aur design" nahi — pehle plan, phir phase-by-phase fix + verify + deploy.

---

## 2. MAPPING — poori website ka map

### 2.1 Pages (15) — kya, kyun, kis order me customer milta hai

| # | Page | Kaam (kyun hai) | Customer kab aata hai |
|---|---|---|---|
| 1 | `index.html` Home | Pehla impression + shop ka raasta | Link click / Google / WhatsApp share se sabse pehle |
| 2 | `shop.html` Shop (88) | Saare pots, filter by space/kind, search | Home CTA / nav se |
| 3 | `product.html` Product (PDP) | Ek pot: photo, size, price, Add | Shop card / Finder result se |
| 4 | `finder.html` Pot Finder | 4-sawal quiz → top-3 + wajah | Home hero / nav se (confused customer) |
| 5 | `cart.html` Cart + Checkout | Bag, set math, delivery, order place | Add ke baad |
| 6 | `track.html` Track | Order code + phone → status timeline | Order ke baad / WhatsApp link se |
| 7 | `account.html` Account | OTP sign-in, orders, Mitti Points | Track / footer / points dekhne |
| 8 | `help.html` Help | FAQ accordion, Most asked | Kahin se bhi (footer/header) |
| 9 | `about.html` About | Brand story (editorial) | Footer se (trust check) |
| 10–13 | terms / privacy / shipping / returns | Legal, simple English | Footer se (checkout se pehle check) |
| 14 | `admin.html` Admin | Owner control (orders, catalogue, points, coupons, tickets) | Sirf owner (login) |
| 15 | `404.html` | Galat link par bhi shop ka raasta | Galat URL par |

Collection pages (`/c/<space>`) shop ke hi filtered views hain — alag page nahi, wahi shop.

### 2.2 Home ka section map (upar se neeche — har section ka kaam)

1. **Announcement strip** (static, 1 line, dismissible) — asal policy line hi, EXAMPLE nahi.
2. **Header** (sticky, solid) — logo (Kiln Arch), nav, search (customer bhasha), Saathi button, Cart pill. Phone ≤57px, total chrome ≤96px.
3. **Hero** — bada pot (asal 88 photo), price, masked-rise headline, 1 primary CTA "Shop all 88", Finder entry. Pot+price+headline+CTA pehli Safari screen par.
4. **Shop by Space** (8 spaces) — customer apni jagah se shuru kare, pot ke naam se nahi.
5. **Bestsellers / Featured** — asal data se (fake "bestseller" badge nahi).
6. **Sets** — Set of 3/4/5 honest math, progress bar, "You saved vs buying singles".
7. **Saathi Quiz entry** — Finder ka darwaza.
8. **Brand story** (editorial, card nahi) — "From clay to your home".
9. **Care / Soak ritual** — pot ki dekhbhaal, trust.
10. **Trust strip** — 4 honest basics hi.
11. **Footer** (3-col) — About, legal, contact, pot-only line.

### 2.3 Product page (PDP) map

Gallery (kiln-arch, asal photos) → name → price + size → pot-only note → trust basics → qty + Add (phone: stepper+heart line 1, Add full-width line 2) → size-check diagram (panel ke BAAD) → good-for tiles → care accordion → related pots. Sticky buy bar sirf tab jab inline Add screen se bahar ho.

### 2.4 Customer journey (link click → tracking)

```
Link click (WhatsApp/Google/QR)
→ Home first screen (5 sec me: kya bech rahe hain, kitne ka, kahan click karein)
→ Shop by Space YA Shop all 88 YA Finder quiz
→ Shop grid (2-col phone) → card (photo, naam, size, price, Add)
→ Product page (photo badi, size samajh, pot-only saaf)
→ Add to Cart → Cart (set math auto, delivery charge yahin dikhe, shaant mascot)
→ Order place (guest, kam fields) → Order code mile
→ Track (code + phone → Seed → … → Delivered timeline)
→ Account (points dikhein, reorder)
→ Support (Help / ticket) agar dikkat
```

Har kadam par rukawat = paisa gaya. Isiliye har kadam ka QA alag hoga (Section 5).

---

## 3. DESIGN — har section ka decision, benchmarks ke saath

### 3.1 Benchmarks (sources ke saath)

| # | Dimension | Benchmark | Source | Status |
|---|---|---|---|---|
| B1 | Spacing grid | 8dp baseline, scale 4/8/16/24/32/48/64 | material.io metrics-keylines (BENCHMARK audit §2) | VERIFIED |
| B2 | Side margins | Phone 16, desktop 24 | Material (same) | VERIFIED |
| B3 | Tap targets | ≥44 (Apple HIG), primary ≥48, gap ≥8 | Material 48 VERIFIED; Apple/WCAG secondary | VERIFIED/SECONDARY |
| B4 | Type | Body ≥16px lh 1.5–1.6; inputs ≥16 (iOS zoom guard); caption ≥12 | frontendchecklist guidance (audit §2) | SECONDARY |
| B5 | Chrome | Header ≤56 phone; strip 1 line ≤40; total ≤96 | Material 56 VERIFIED | VERIFIED/SECONDARY |
| B6 | Hero fold | 57% viewing time above fold; 74% first 2 screenfuls; product frame-1; 1 CTA; no carousel/preloader | NN/g scrolling-and-attention 2018 — fresh search 2026-12-05: "people spent about 57% of their page-viewing time above the fold and 74% in the first two screenfuls" | VERIFIED |
| B7 | Card/PDP order | Card: photo sabse badi + name + size + price; PDP: gallery→name→price+size→trust→qty+Add→care→related | SECTION_BENCHMARKS 2026-12-04 (Sill/Ugaoo live-opened) | SECONDARY |
| B8 | Sticky buy bar | 64–76px + safe-area, sirf inline ATC scroll-out ke baad | 3 consistent guides (audit §2) | SECONDARY |
| B9 | Checkout | Abandonment 70.22% (50 studies); guest default; 7–8 fields; delivery charge cart me hi; 0 upsell/mascot checkout me | Baymard — fresh search 2026-12-05: "Average documented cart abandonment rate 70.22%"; "better checkout design can lift conversion rates by 35.26%" | VERIFIED |
| B10 | Mascot restraint | Guide, salesman nahi; allowed: quiz, empty cart, success, care, 404; banned: checkout, price/CTA ke paas, photo overlay | SECTION_BENCHMARKS §8 + mascot lessons | SECONDARY |
| B11 | Motion | UI 100–300ms; hero total <800ms; reduced-motion = final; transform/opacity only | NN/g via summaries + HERO_REVEALS local | SECONDARY |
| B12 | Brand direction | Aesop: editorial, saans, kam shor. The Sill: quiz + care + size guide. Ferm Living: bade sunlit photos. Ugaoo: India grid pattern (fake-MRP game REJECTED for Aangan) | Prior research (2026-11-29/12-04) + fresh The Sill check 2026-12-05: sizing guide, care, damage guarantee pattern | SECONDARY (live pixels UNVERIFIED — live browser chahiye) |

### 3.2 Design decisions (section-wise — kya, kahan, kyun)

- **Hero:** Combo "Gamla Pehle, Headline Rise" — pot frame-1, masked word-rise headline, 1 CTA. Kyun: B6 — pehli screen hi decision hai. Carousel/preloader/parallax BANNED.
- **Header:** Fresh B (Kiln Arch) jaari (founder final pick pending). Search customer bhasha me ("living room ke liye gamla" type), technical nahi.
- **Cards:** 4 lines hi (photo, naam, size, price+Add). 7-line card generic lagta tha.
- **Shop:** sort pills 1 scroll row (phone), 2 labeled filter rows (KIND / SPACE). Pehla card jitna upar ho sake.
- **PDP:** buy panel size-diagram se PEHLE. Sticky bar backup hai, main raasta nahi.
- **Finder:** asal 4-step quiz, photo tiles (88 ki asal photos), "1 of 4" progress, result top-3 + honest why-line.
- **Cart:** shaant. Mascot hidden. Delivery charge cart me hi (B9 — surprise cost sabse bada abandon reason). Set math ek line me imaandaar.
- **Track:** stacked form + Copy code + sprouting timeline (stage states hi, fake dates nahi).
- **Type/spacing:** Fraunces headings / Inter body, spacing tokens --sp-1..8, section rhythm phone 32 / desktop 48.
- **Colors:** Deep Green Courtyard — deep green + ivory, terracotta sirf pot, muted gold thin accent. No emoji in UI.
- **Motion:** GSAP + ScrollTrigger + Lenis self-hosted (~53KB gzip). Stagger sirf pehle 12 cards. Reduced-motion = final state.

---

## 4. POSSIBLE MISTAKES — har section me kya galti ho sakti hai (pehle list)

| # | Section | Galti jo ho sakti hai | Rok (guard) |
|---|---|---|---|
| M1 | Hero | Pot itna bada ki CTA Safari fold ke neeche; headline kat jaye | Measured gate (b): CTA bottom ≤ fold, 360/393/430 teeno par |
| M2 | Hero | AI/stock pot galti se lag jaye | 88-photo file-match check har deploy se pehle |
| M3 | Header | Chrome 96px se zyada; search technical bhasha me; duplicate logo | Measured chrome; customer-bhasha search test; duplicate-ID gate (e) |
| M4 | Shop | Filters itne lambe ki pehla product fold ke bahut neeche; product silently hide | First-card top measured; "Showing X of 88" + Clear filter hamesha; zero-match = full list |
| M5 | Shop card | Mascot card ka size text dhake (M3 defect hua tha) | Mascot auto-hide over content; buy-zone screenshot check |
| M6 | PDP | Size diagram name/price/Add ko neeche dhakele | Order fixed: gallery→buy panel→size; measured name/price/Add tops |
| M7 | PDP | Sticky bar + inline Add dono ek saath (double) | IO-gated sticky — sirf inline off-screen par |
| M8 | PDP | Model number/SKU customer ko dikhe | Grep gate: model_id leak = 0 |
| M9 | Cart | Delivery charge late dikhe; mascot shor kare; qty tamper UI tode | Charge cart me; mascot hidden test; qty clamp 1–50 UI+server |
| M10 | Checkout | Zyada fields, forced account | Guest default, 7–8 fields (B9) |
| M11 | Track | Galat phone par data leak; fake dates | 404 zero-leak probe; stage states hi |
| M12 | Finder | Result me fake wajah / galat pot | Top-3 asal data se, why-line data-bound |
| M13 | Admin | Dark-on-dark; table phone par kata | Contrast ≥4.5:1 measured; table scroll wrapper |
| M14 | Saari site | Fake discount/review/stock ghus jaye | Grep gates: banned words list (handmade, Jaipur, Garden, bestseller, % OFF) |
| M15 | Saari site | Spacing off-grid, tap <44, overflow | Measured gate (c)(f) har page |
| M16 | Deploy | Galat file-list se nested handlers gayab (R16 me hua tha) | Deploy list hamesha local repo `git ls-files` se; live SHA match + cron 401 + catalog check |
| M17 | Photos | Backgrounds mix → generic feel; plant rim dhake; base/feet drift | Photo pipeline phase (Section 6, Phase 3); base-zone inspection har photo |
| M18 | SEO | Duplicate JSON-LD/titles; soft-404 | 1 JSON-LD; unique titles; real 404 status |
| M19 | iPhone | Safe-area 0 (viewport-fit miss — f229039 me fix hua) | viewport-fit=cover 15/15 pages; asal iPhone check founder phone par |
| M20 | Data | Neon bina live shop khaali dikhe aur hum "live" bol dein | Live catalog check deploy ke baad; khaali = khaali hi bolenge |

Listed galti repeat = STOP + REJECT (founder rule jaari).

---

## 5. QA VERIFICATION PLAN — har phase ke liye

### 5.1 Har phase par ye 6 jaanch (ek bhi miss = phase complete nahi)

1. **Phone Visual Auditor — Measured Visual Gate** (permanent persona): 6 pages × 3 asli phone sizes (360 / 393 iPhone 15 / 430, Safari fold = height −125) = 18 page-views. Checks: (a) sticky bar ke neeche chhupa 0, (b) CTA/price/photo fold ke upar, (c) 8pt grid + 16px margins + 44px+ targets, (d) wrap saaf, (e) duplicate 0, (f) overflow 0. Screenshots own-eyes dekhe jayenge, numbers ke saath report.
2. **Independent Check** — builder ≠ checker. Alag team/agent kholkar verify karegi. Builder ke "sab pass" par bharosa nahi.
3. **User-Test (poori role list)** — customer, frontend dev, backend dev, UI/UX designer, QA, SEO, security, content, admin/owner, support — har role ki nazar se, end-to-end order samet. Score 9+ target.
4. **Automated tests** — unit 23/23 + backend 215/215 (Postgres par fresh). Backend diff 0 ho to bhi unit fresh chalega.
5. **Guardian Angel + Devil's Advocate** — Guardian evidence bina "done" veto karega; Devil's Advocate todne ki koshish karega (edge cases, post-launch errors). Dono ki report founder ko dikhegi.
6. **Rules grep gates** — 88-pots file-match, banned words (handmade/Jaipur/Garden/fake discount), pot-only line present, model-number leak 0, English-only surface, price config se.

### 5.2 3-Pause Gate (har bade phase par)

- **Sign In** (build se pehle): intent + coverage map + mistake list (Section 4) + benchmark (Section 3) — ye plan wahi hai.
- **Time Out** (deploy se pehle): Guardian veto check, chaos test (network cut, corrupt cart, galat OTP), rollback ready (pichla deploy commit noted).
- **Sign Out** (handover se pehle): Fresh-Eyes review, delivered copy khud kholkar dekho, near-miss ek line me record.

### 5.3 Deploy verification (har deploy par)

Live home 200 · styles/app/premium/index SHA == repo HEAD · catalog status saaf report (Neon hai to 88, nahi to 500 = blocker saaf bola jayega) · cron 401 fail-closed · purani v1 site untouched · live screenshots (live browser route se; VM Chromium tunnel fail hai — UNVERIFIED saaf likhenge jab tak na ho).

---

## 6. PHASE-BY-PHASE BUILD PLAN

**Phase 0 — PLAN (ye file).** Kya: study + mapping + design + mistakes + QA + phases. Verify: founder padhkar haan/na. Founder ko dikhega: ye plan simple bhasha me. **Haan chahiye: "Plan theek hai, Phase 1 shuru karo." Bina is haan ke build nahi.**

**Phase 1 — Fix HIGH defects + gate fixes live.** Kya banega: H1 desktop Saathi visible, H2 admin contrast, M3 mascot card overlap, M4 admin table scroll, M6 real 404, M7 single JSON-LD, M8 unique collection titles, M9 qty clamp UI. Saath me f229039 (spacing tokens, Safari fold, viewport-fit) deploy. Verify: poora Section 5 (measured gate + independent check + user-test + 215/23 tests). Founder ko dikhega: phone+laptop screenshots har page, score report. **Haan chahiye: deploy haan (V2 link par hi).**

**Phase 2 — Neon live data.** Kya: founder Neon signup (Singapore) → Vercel env `DATABASE_URL` + `ADMIN_ENABLED=true` + `CRON_SECRET` (secure route, chat me kabhi nahi) → migrate + seed 88 → live catalog 88. Verify: live order end-to-end (test order, phir admin se saaf), points settle, track. Founder ko dikhega: live link par asal 88 pots. **Haan chahiye: founder ka Neon step (uski ek step) + seed haan.**

**Phase 3 — Photo pipeline (generic feel ka asal ilaaj).** Kya: 88 photos ka background ek tone, har product kam se kam 5 photos (66 ke paas abhi 1–4), base-zone inspection har photo, space tiles me real place context. Real shoot (G7) founder decision — bina shoot ke catalogue photos hi, rights confirm ke baad hi. Verify: photo-by-photo checker (base verdict alag), 88-match dobara. Founder ko dikhega: before/after photo set. **Haan chahiye: shoot haan/na + photo set approval (image dekhkar).**

**Phase 4 — Launch-ready polish.** Kya: pricing final (₹699 haan ho to apply, warna ₹450 jaari), 67 naam approval apply, legal details (GSTIN/grievance/seller — founder dega, invent nahi), seed-packet claim confirm/remove, header final pick lock, asal iPhone Safari test (founder phone). Verify: user-test 9+ target, Guardian sign-off, Devil's Advocate attacks band. Founder ko dikhega: launch checklist tick ke saath. **Haan chahiye: launch haan — isse pehle "launch" shabd nahi.**

**Phase 5 — Launch + operate.** Kya: domain (founder decision), WhatsApp number (public, personal kabhi nahi), Razorpay KYC (founder), analytics instrumentation (abhi naap = 0 — sabse bada gap), backup-restore saboot. Verify: synthetic health checks, pehla asal order monitor. **Haan chahiye: har live step ki alag haan (domain, payment, posting).**

**Kill / stop criteria:** kisi phase me listed galti repeat → STOP + REJECT, phase wapas. User-test 9 se neeche → launch nahi. Neon bina "live shop" ka daava nahi.

---

## 7. TEAMS — har phase ke liye personas

| Persona | Kaam | Kis phase me |
|---|---|---|
| **E-commerce Expert** | Dukaan ka structure: pages, filters, PDP order, checkout flow | 0, 1, 4 |
| **Sales Person** | Bikwana: hero copy, set math presentation, Finder why-lines, trust (fake urgency kabhi nahi) | 1, 3, 4 |
| **Phone Visual Auditor** | Measured Visual Gate — 360/393/430, Safari fold, screenshots own-eyes | Har phase (gate) |
| **Guardian Angel** | Independent oversight, evidence bina "done" veto | Har phase |
| **Devil's Advocate** | Todne ki koshish: edge cases, tamper, chaos | Har phase |
| **UI/UX Designer** | Spacing system, type scale, premium feel, consistency | 1, 3 |
| **Frontend Developer** | Build (builder) | 1, 3, 4 |
| **Backend Developer** | API/DB (sirf zaroorat par — backend abhi stable hai) | 2, 5 |
| **QA / Independent Checker** | Builder se alag verify, user-test roles | Har phase |
| **Security (BugHunter skills)** | Sirf apne product par defensive audit | 1, 4 |
| **Content / SEO** | English copy, titles, JSON-LD, sitemap | 1, 4 |
| **Photo Team** | Photo pipeline, base inspection | 3 |
| **Owner/Admin Tester** | Admin roz ka kaam test kare | 1, 2 |
| **Support Tester** | Ticket flow, Help jawab | 2, 4 |
| **Analytics** | Naap lagana (abhi gap hai) | 5 |

Builder ≠ Checker ≠ Rechecker. Deploy sirf ek hi karega (single-deployer).

---

## Coverage map (research complete check)

- [x] Cheez kya hai + types — Section 1, 2
- [x] Kaun — customer journey, teams Section 2.4, 7
- [x] Pricing/economics — ₹450 + sets jaari, ₹699 pending (Section 1.3, Phase 4)
- [x] Demand ka proof — asal order local proven; live demand UNVERIFIED (Neon bina) — saaf likha
- [x] Competitors — Aesop, The Sill, Ferm Living, Ugaoo, Baymard, NN/g (Section 3.1)
- [x] Bechne ka tareeka — journey + Sales Person (Section 2.4, 7)
- [x] Tools/stack verified — GSAP 31,810★, Lenis 17,632★ (ANIMATION_PREMIUM, GitHub real page)
- [x] Legal/rules — RULE_BOOK + legal pages; lawyer/CA review pending (Phase 4)
- [x] Risks/failure — Section 4 (M1–M20)
- [x] Ulta case — Section 1.3 (kya galat hai)
- [x] Global benchmark — Section 3.1
- [x] Gaps — photos, analytics, Neon (Section 1.3)
- [x] Possible mistakes pehle — Section 4
- [x] Har daave ka source + date — reports cited; UNVERIFIED list neeche

## UNVERIFIED (saaf-saaf)

1. Asal iPhone Safari par live check — founder ke phone par baki.
2. Live screenshots VM se nahi hote (Chromium tunnel fail) — live browser route chahiye.
3. Brand live pixels (Aesop/The Sill/Ferm/Ugaoo ke current px) — live browser measurement nahi hua.
4. Full 215-suite is VM me fresh nahi chali (Postgres nahi) — pichla recorded run 215/215 tha; Phase 1 me fresh chalegi.
5. Live demand / asal customer order — Neon ke baad hi proof milega.

## Founder ke pending faisle (ek-ek karke, is order me)

1. **Is plan ki haan** (Phase 1 shuru karne ke liye) — sabse pehla.
2. Header final pick (Fresh B jaari hai, recommended).
3. Neon signup (Phase 2 ki ek step).
4. ₹699 pricing haan/na; 67 naam approval; seed-packet claim; mascot saucer.
5. Photo shoot (G7) haan/na (Phase 3).
6. Legal details + WhatsApp number + domain (Phase 4–5).

---
*Report: MASTER_PLAN_2026-12-05.md — Drive "Aangan" folder me bhi. STATUS update saath me. Build founder haan ke baad hi, phase by phase.*
