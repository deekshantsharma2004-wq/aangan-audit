# AANGAN — REQUIREMENTS MASTER (2026-12-05)

**Founder order (2026-12-05 17:26 IST):** "Kuch bhi bhoolo mat. Requirements ek jagah likh lo — kaisa banana hai, kya banana hai, kyun banana hai — phir build banao. Koi part miss mat karo."

**Ye file aage ke har round ka SINGLE SOURCE hai.** Naya round shuru karne se pehle ye file padho. Nayi requirement mile to yahin add karo (date + source ke saath), doosri jagah nahi.

**Har requirement ke 4 hisse:** (1) KYA banana hai (2) KAISA banana hai (3) KYUN banana hai (4) SOURCE (exact file + date).
**Status ticks:** `[DONE — saboot]` / `[IS ROUND ME]` / `[FOUNDER STEP]` / `[BAAD KA PHASE]` / `[UNVERIFIED]`.

**Conflict rule:** do sources me alag baat ho to dono likho; founder ka BAAD wala order jeetta hai.

**Sources padhe gaye (2026-12-05):** MASTER_PLAN_2026-12-05.md, RULE_BOOK.md, MASTER_DIRECTIVE_2026-12-05.md, LEAN_VISUAL_DIRECTIVE_2026-12-05.md, WEBSITE_DEV_DIRECTIVE_2026-12-05.md, CREATIVE_WORKFLOW_2026-12-05.md, COMMERCE_EXPERIENCE_2026-12-05.md, PLATFORM_BRIEF_2026-12-05.md, DESIGN_CORRECTION_2026-12-05.md, DISCOVERY_EXECUTION_REPORT_2026-12-05.md, COMPLETE_WEBSITE_REPORT_2026-12-05.md, PREMIUM_ELEMENTS_REPORT_2026-12-05.md, TILE_COMPOSITES_V2_REPORT_2026-12-05.md, PLACEMENT_MAP_2026-12-05.md, LISTING_AUDIT_2026-12-05.md, EXPERTISE_RESEARCH_2026-12-05.md, REELS_REFERENCE_2026-12-03.md, AANGAN_TEAM_SYSTEM_2026-12-03.md, AANGAN_SEPARATE_TEAM_ROSTER.md, ~/MEMORY.md (Aangan entries), ~/AGENTS.md (Aangan rules), ~/workspace/goals/aangan-terracotta-pots-website-and-fast-sell-out/files/STATUS_2026-11-30.md, 12 aangan_* skills (~/workspace/custom-skills/).

**Current state snapshot (2026-12-05):** Live https://aangan-store-v2.vercel.app (commit dee1610 premium frontend). Local repo `aangan-store/` HEAD aage hai (premium-elements commits + Measured Visual Gate f229039) — deploy nahi hua. #1 blocker: Neon DATABASE_URL nahi — live shop khaali, catalog API 500.

---

## 1. Brand & identity

### R1.1 Brand name = Aangan; tagline "Apna Aangan, Apni Mitti"
- **KYA:** Customer surface par brand "Aangan" + tagline.
- **KAISA:** Header/logo me locked roop; tagline header me (RULE_BOOK se locked).
- **KYUN:** Pehchan + yaad rehne wali line; founder ne lock kiya.
- **SOURCE:** RULE_BOOK.md; STATUS_2026-11-30.md (2026-12-02 rebuild note); MASTER_PLAN_2026-12-05.md §Rules.
- **Status:** [DONE — live header me hai; STATUS 2026-12-02 rebuild note]

### R1.2 Mascot "Saathi" LOCKED — character kabhi nahi badalna
- **KYA:** Red terracotta pot body, green plant hair, black bead eyes, pink blush, small arms/legs, red tray.
- **KAISA:** Sirf locked Saathi assets use honge. Proportions/face/hair/tray/material kabhi nahi badalna. Helpful, kabhi intrusive nahi; forced popup/continuous movement nahi. Checkout par bilkul shaant. Price/CTA zone me shor nahi.
- **KYUN:** Brand pehchan; founder ko baar-baar naya mascot nahi chahiye; checkout par shanti = bharosa.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md (Saathi LOCKED); MASTER_PLAN_2026-12-05.md §Rules; ~/MEMORY.md Aangan entry (2026-12-05).
- **Status:** [DONE — locked assets site par hain] (saucer/tray detail founder decision pending — §10)

### R1.3 Personal name business surface par kabhi nahi
- **KYA:** Founder ka personal naam website/posts/invoices par nahi.
- **KAISA:** Sirf jahan platform legally account owner maange wahan (private, customer ko invisible).
- **KYUN:** Founder rule 2026-11-30: "mujhe mera naam kahi nahi dena".
- **SOURCE:** ~/MEMORY.md (NO PERSONAL NAME rule, 2026-11-30).
- **Status:** [DONE — site copy me personal naam nahi; grep se verify karna har round]

### R1.4 Site English-only (customer surface)
- **KYA:** Website ka saara customer-facing text professional English me.
- **KAISA:** Hindi toggle hata diya gaya; Hindi data DB/code me rakha hai (delete nahi). Founder ke saath chat uski bhasha me — product aur chat alag.
- **KYUN:** Founder ENGLISH-PROFESSIONAL RULE (2026-12-04, permanent) + Aangan English-only lock.
- **SOURCE:** ~/AGENTS.md ENGLISH-PROFESSIONAL RULE; STATUS_2026-11-30.md (2026-12-02 note); MASTER_PLAN_2026-12-05.md §Rules.
- **Status:** [DONE — English-only live]

### R1.5 Brand personality: warm, premium, Indian-contemporary
- **KYA:** Warm ivory/cream bg, deep forest green, terracotta accents, editorial serif headlines + clean sans body.
- **KAISA:** Design tokens pehle document karo (palette, type scale, spacing, radius, shadows, buttons, cards, aspect ratios, icons, animation principles); page-to-page casual token change nahi.
- **KYUN:** Premium feel = bharosa + behtar price perception; generic look founder ne reject kiya.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md; ~/MEMORY.md (final visual direction 2026-12-05 06:30 IST).
- **Status:** [DONE — tokens DESIGN_TOKENS.md + styles.css me]

### R1.6 Banned words/claims (customer copy)
- **KYA:** "handmade" banned; Jaipur mention banned; "Garden" space banned; no fake discount/review/rating/stock/countdown/urgency/"bestseller" (bina sales data).
- **KAISA:** Copy likhne ke baad banned-word grep gate (Jidoka) chalao.
- **KYUN:** Jhootha claim = bharosa khatam + legal risk; founder ke locks.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §Rules; MASTER_DIRECTIVE_2026-12-05.md; ~/MEMORY.md.
- **Status:** [DONE — copy me nahi; har round grep mandatory]

---

## 2. Product / data sach (88 pots, sizes, prices, pot-only)

### R2.1 Sirf 88 asli pots — koi AI/stock/lookalike pot kabhi nahi
- **KYA:** Har creation/generation/mockup/edit me sirf 88 pots ki asal photos.
- **KAISA:** Mockup me pot chahiye to 88 ki real photo use karo. Sketch/generated image sirf direction hai — uska AI pot final me kabhi nahi.
- **KYUN:** Founder order 2026-12-04: "jo apni list hai na 88 pots hain, unke alawa doosra pot aana hi nahi chahiye kisi bhi creation me." Customer ko wahi mile jo photo me hai.
- **SOURCE:** ~/MEMORY.md (ONLY OUR 88 POTS, 2026-12-04); ~/AGENTS.md DESIGN-FIRST (88-pots rule); MASTER_PLAN_2026-12-05.md §Rules.
- **Status:** [DONE — site par sirf 88 asli; har image round me gate]

### R2.2 Pot-only disclosure har jagah
- **KYA:** "Pot only — plant / soil / saucer / stand NOT included" line.
- **KAISA:** Jahan pot dikhe (home/shop/product/cart/footer) wahan ye line. Photo se confusion ho sakta hai to wahan khaas taur par.
- **KYUN:** Customer galat ummeed na rakhe; returns/complaints kam.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md; MASTER_PLAN_2026-12-05.md §Rules + §1.2.
- **Status:** [DONE — home/shop/product/cart/footer me hai]

### R2.3 Sizes sirf PDF se — direction-unverified size kabhi assume nahi
- **KYA:** Har pot ka size (height/width/opening/base) PDF catalogue se.
- **KAISA:** Unlabelled-direction sizes par assumed height kabhi nahi. Size guide: diagram, consistent scale, kabhi invented nahi. Scale unproven ho to "illustrative" label.
- **KYUN:** Set-of-3 size galti (2026-12-05) — wrong relative sizes, assumed height, founder ne pakda: "bina check kiye bhej diya."
- **SOURCE:** ~/MEMORY.md (Set-of-3 fix lock, 2026-12-05); MASTER_DIRECTIVE_2026-12-05.md (Size Guide).
- **Status:** [DONE — data PDF se; har image se pehle PDF match gate §4]

### R2.4 Price jaari: ₹450 base; tiers 450/500/525/600/750/900; sets ₹1,199/₹1,599/₹1,999
- **KYA:** Live price config.
- **KAISA:** Central pricing engine; server order se pehle recalculate kare; double-apply/stale price/false MRP/negative qty kabhi nahi. MRP = price (fake discount nahi).
- **KYUN:** Ek hi sach — customer aur server dono same math; fake MRP = jhooth.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §Rules + §1.2; MASTER_DIRECTIVE_2026-12-05.md (pricing engine).
- **Status:** [DONE — live config; price math verified §1.2]

### R2.5 CONFLICT: RULE_BOOK purana ₹300 vs live ₹450
- **KYA:** Do jagah alag base price.
- **KAISA:** Live config ₹450 chal raha hai; ₹300 purana record hai.
- **KYUN:** Founder ka baad wala/live config jeetta hai.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §Rules ("RULE_BOOK ka purana ₹300 conflict recorded hai").
- **Status:** [DONE — ₹450 jeeta; RULE_BOOK update baki — founder step nahi, doc fix]

### R2.6 CONFLICT: Set-of-3 ₹1,199 vs ₹899
- **KYA:** Sent benchmark image me "Sets of 3 at ₹1,199"; kuch jagah ₹899 ka zikr (founder task note 2026-12-05).
- **KAISA:** Live data ₹1,199 hai (savings ₹151). ₹899 apply nahi hua.
- **KYUN:** Bina founder haan price change nahi; math verified ₹1,199 par.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §1.2; ~/MEMORY.md (benchmark image trust strip).
- **Status:** [FOUNDER STEP — ₹899 chahiye to founder haan lagegi; abhi ₹1,199 jeeta]

### R2.7 ₹699 saver-ladder — approval pending, apply nahi
- **KYA:** Proposed ladder: single ₹699, 2@₹1,349, 3@₹1,999, 4@₹2,599, 5+seeds@₹3,199, 6@₹3,749.
- **KAISA:** Founder haan ke baad hi config change; margin calc pehle.
- **KYUN:** Pricing founder ka faisla; bina haan daam badalna = galti.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §Rules; ~/MEMORY.md (saver-ladder awaiting approval).
- **Status:** [FOUNDER STEP]

### R2.8 67 product names pending
- **KYA:** 88 me se 67 products ke final naam founder se confirm hone hain.
- **KAISA:** Naam mile to data update; customer ko model number/SKU kabhi nahi dikhana.
- **KYUN:** Naam = pehchan + search; SKU customer ke liye bekaar.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §1.3 (founder decisions pending); PRODUCT_VERIFICATION_REGISTER_67_2026-11-13.md.
- **Status:** [FOUNDER STEP]

### R2.9 Product Truth Database — ek canonical record per product
- **KYA:** id, name, SKU, slug, price, dimensions, shape, colour, finish, material, weight (if measured), suitable_spaces, limitations, set_eligibility, stock_status, approved images + approval status, description, shipping attrs.
- **KAISA:** Validation: duplicates/missing prices/invalid dims/wrong bundles/unapproved images roke. Hardcoded conflicting prices nahi.
- **KYUN:** Ek sach, har jagah wahi — galat price/size ki jad yahi band hoti hai.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md (Product Truth Database).
- **Status:** [DONE — product_master.csv + DB schema; Neon live hona baki §7]

### R2.10 8 spaces hi: Living Room, Balcony, Bedroom, Desk, Shelf, Dining, Gifting, Bathroom
- **KYA:** Space categories fixed list.
- **KAISA:** Multi-space tags — same product record/price/URL, duplicated inventory nahi.
- **KYUN:** Customer apne kamre se dhoondhta hai; "Garden" banned (founder lock).
- **SOURCE:** MASTER_PLAN_2026-12-05.md §Rules; MASTER_DIRECTIVE_2026-12-05.md (Space collections).
- **Status:** [DONE]

### R2.11 Gifting tile gift-packaging promise nahi karega
- **KYA:** Gifting category hai, lekin gift packaging ka vaada nahi.
- **KAISA:** Copy me packaging claim nahi; gift mode = existing pots only.
- **KYUN:** Jo service hai hi nahi, uska vaada = jhooth.
- **SOURCE:** ~/MEMORY.md (2026-12-05 guardrails); MASTER_DIRECTIVE_2026-12-05.md (gift mode).
- **Status:** [DONE]

### R2.12 Seed-packet claim + mascot saucer — founder decisions
- **KYA:** Seed packet included bolna hai ya nahi; mascot ke tray/saucer ka final roop.
- **KAISA:** Founder haan ke bina claim nahi.
- **KYUN:** Claim = vaada; bina stock/decision ke bolna galat.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §1.3; STATUS_2026-11-30.md.
- **Status:** [FOUNDER STEP]

---

## 3. Design / UI-UX (final direction, premium bar, gates)

### R3.1 FINAL VISUAL DIRECTION = BUILT DESIGN (06:30 order jeeta)
- **KYA:** Right-side built site (local HEAD daf95a5 lineage) approved final direction hai. Founder ki sent image (hero "Where will your pot live?", trust strip 88 · From ₹450 · Sets of 3 at ₹1,199, Featured Pots) sirf reference hai.
- **KAISA:** Keep: cream/earthy bg, premium typography, minimal layout, Saathi positioning+scale as built, 4 category cards (Balcony/Desk/Living Room/Gifting), product cards/spacing/rounded corners/green accents, same look on mobile. Functional/responsive/accessibility improvements allowed; visual identity sirf founder approval se.
- **KYUN:** Founder ne khud kaha built design final hai — baar-baar direction badalna waste hai.
- **SOURCE:** ~/MEMORY.md (AANGAN FINAL VISUAL DIRECTION, 2026-12-05 06:30 IST).
- **Status:** [DONE — built design hi live direction]

### R3.2 CONFLICT: exact-format (05:32) vs built-design-final (06:30)
- **KYA:** Pehle order: sent image ko exact copy karo. Baad ka order: built design final, image reference only.
- **KAISA:** 06:30 wala jeeta. Exact-format rounds ke reports record me hain, direction ab built design hai.
- **KYUN:** Founder ka baad wala order jeetta hai (conflict rule).
- **SOURCE:** ~/MEMORY.md ("supersedes the earlier exact-copy/perfect-match-to-photo order"); EXACT_FORMAT_REPORT_2026-12-05.md (purana round).
- **Status:** [DONE — 06:30 jeeta]

### R3.3 DESIGN-FIRST workflow: Design → 3 sketch options → founder pick → Build → screenshot-vs-benchmark check
- **KYA:** Har bade design kaam ka order.
- **KAISA:** Sketch sirf direction; final me sirf 88 asli photos + locked Saathi. Build ke baad screenshot vs benchmark side-by-side, farak ki list; farak khatam hue bina "done" nahi.
- **KYUN:** Founder dekh kar pick karta hai, describe nahi kar sakta; redo loops sabse mehenga kharcha.
- **SOURCE:** ~/AGENTS.md DESIGN-FIRST BENCHMARK WORKFLOW (2026-12-05, permanent).
- **Status:** [DONE — process lagu; har naye design round me]

### R3.4 Premium bar — generic/cheap elements reject
- **KYA:** Har element (card, button, strip, icon) premium, big-company level.
- **KAISA:** Element-Necessity Question: har element se poochho "ye hai hi kyun? hatane se behtar hoga kya?" Jo justify na kare, hatao/sikodo. Premium elements audit + benchmark (Aesop editorial, The Sill quiz/care/size, Ferm Living bade photos).
- **KYUN:** Founder ne live site ke elements "cheap" kahe (2026-12-05) — design/layout theek, elements kamzor.
- **SOURCE:** ~/AGENTS.md ELEMENT-NECESSITY QUESTION; PREMIUM_ELEMENTS_REPORT_2026-12-05.md; MASTER_PLAN_2026-12-05.md §3.1 B12; ~/MEMORY.md.
- **Status:** [IS ROUND ME — premium-elements commits local hain, deploy pending]

### R3.5 Measured Visual Gate (phone sizes par naap kar check)
- **KYA:** Koi frontend "done" tabhi jab measured check pass ho.
- **KAISA:** Asli phone sizes 360 / 393 (iPhone 15) / 430 + Safari fold (viewport minus browser chrome). Checks: (a) koi interactive element sticky/fixed bar ke neeche chhupa nahi (max-scroll par bhi), (b) key cheezein (CTA, photo, price) Safari fold ke upar, (c) spacing ek system (8pt grid, 16px margins, 44px+ tap targets), (d) text wrap/alignment saaf, (e) duplicate element nahi. Jahan mumkin automated (Playwright measurements).
- **KYUN:** Founder ko 3-4 baar screenshot bhejna pada kyunki "dikhne me theek" bolkar pass ho jata tha — naapkar nahi dekha jata tha.
- **SOURCE:** ~/AGENTS.md VISUAL ERROR CLASS + MEASURED-VISUAL GATE (2026-12-05); MASTER_PLAN_2026-12-05.md (f229039, 18 page-views gate PASS).
- **Status:** [DONE local — f229039 gate PASS; deploy pending]

### R3.6 Phone Visual Auditor persona (permanent)
- **KYA:** Har frontend team me ek permanent persona jo phone sizes par khud kholkar, screenshots own-eyes dekhkar measured audit kare.
- **KAISA:** Bina uski report ke delivery nahi.
- **KYUN:** Shivaaye incident — founder ko khud screenshots bhejne pade.
- **SOURCE:** ~/AGENTS.md PHONE VISUAL AUDITOR PERSONA (2026-12-05).
- **Status:** [DONE — process lagu]

### R3.7 Benchmarks (naapne ke number)
- **KYA:** Spacing 8dp baseline (4/8/16/24/32/48/64); side margins phone 16 / desktop 24; tap targets ≥44 (primary ≥48, gap ≥8); body ≥16px lh 1.5–1.6, inputs ≥16 (iOS zoom guard), caption ≥12; header ≤56 phone, strip 1 line ≤40, total ≤96; hero: product frame-1, 1 CTA, no carousel/preloader (57% viewing time above fold — NN/g).
- **KAISA:** Har round in numbers se measure karo; deviation likho.
- **KYUN:** "Achha lag raha hai" saboot nahi — number saboot hai.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §3.1 (B1–B12, sources ke saath).
- **Status:** [DONE — benchmarks documented; har round measure]

### R3.8 Hero fold fix (Safari bar ke neeche headline katna)
- **KYA:** Hero headline + CTA Safari fold ke andar.
- **KAISA:** dee1610 me CTA 954→841; f229039 me fold ke andar 613/636/632 (360/393/430).
- **KYUN:** Founder ki #1 shikayat — pehli screen par hi kata hua text.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §1.3.
- **Status:** [DONE local f229039 — deploy pending; live par abhi dee1610 hai, kat sakta hai]

### R3.9 Header final pick
- **KYA:** Header Fresh B (Kiln Arch) laga hai; final pick founder pending.
- **KAISA:** Header ≤56px phone target; sab 14 pages par consistent.
- **KYUN:** Header irritate karta tha (founder shikayat #2).
- **SOURCE:** MASTER_PLAN_2026-12-05.md §1.2/§1.3; STATUS_2026-11-30.md (Header Option C purana lock — baad me Fresh B).
- **Status:** [FOUNDER STEP — final pick]

### R3.10 Animation: restrained, purposeful; GSAP+Lenis decision
- **KYA:** Animation premium round: GSAP+Lenis ~53KB gzip, checker PASS. Reduced-motion = final state. Checkout shaant. Saathi wave/point/celebrate briefly.
- **KAISA:** Lenis/GSAP rakhein ya hatayein — founder decision pending (§10). Animation kabhi content ko roke nahi; no-JS par content dikhe.
- **KYUN:** Premium feel bina slow/bhaari site ke; motion-sensitive users ka khayal.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §1.1; MASTER_DIRECTIVE_2026-12-05.md (Animation); ANIMATION_PREMIUM_2026-12-05.md.
- **Status:** [DONE built — Lenis/GSAP keep/remove FOUNDER STEP]

### R3.11 Responsive 320–1440+, no overflow/clipped text/distorted images
- **KYA:** Har device size par perfect jamna.
- **KAISA:** Lazy-load below fold, aspect ratios reserve (no CLS), touch targets.
- **KYUN:** Customer phone par hai; toota layout = no sale.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md (Responsive); ~/AGENTS.md PERFECT-FRONTEND RULE.
- **Status:** [DONE — gate me check hota hai]

### R3.12 20-Fixes Website Gate + Website Launch Gate
- **KYA:** "Ready/done" se pehle 20 fixes audit (horizontal scroll 0, broken links 0, mobile menu, favicon, titles, meta, footer links, custom 404, dynamic copyright, compressed images, broken buttons 0, success/error messages, placeholder 0, unused nav 0, mobile overflow 0, logo clickable, tel:/mailto:, har page mobile optimized). Launch gate: noindex/robots leftover, canonical, sitemap + Search Console, OG/favicon/alt, asal 404 status, redirects, structured data validate, Lighthouse + CWV budget (LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 p75, score ≥90).
- **KAISA:** Har item PASS (saboot) / FIXED / N/A (wajah).
- **KYUN:** Chhoti galtiyan hi site ko sasta dikhati hain; launch par SEO/perf galti mehenga padta hai.
- **SOURCE:** ~/AGENTS.md 20-FIXES + WEBSITE LAUNCH GATE (2026-12-05).
- **Status:** [IS ROUND ME — har delivery se pehle lagu]

### R3.13 No text on pot image; no model number/SKU to customer
- **KYA:** Pot photo par text overlay nahi; SKU/model number customer ko nahi.
- **KAISA:** Image generation me text kabhi nahi; listing me sirf naam.
- **KYUN:** Text-on-image = AI-look + galat spec ka risk; SKU customer ke kaam ka nahi.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §Rules; MASTER_DIRECTIVE_2026-12-05.md (no AI text for specs).
- **Status:** [DONE]

---

## 4. Images / photos (compositing rules, placement types, no-AI-look)

### R4.1 Original photo = identity reference; pot kabhi nahi badalna
- **KYA:** Compositing me pot ka shape/silhouette/handles/rim/opening/base/pattern/texture/colour/proportions same rahe.
- **KAISA:** Exact cutout from verified real photo on generated background; size/proportions alter nahi, stretch nahi. Measured identity checks.
- **KYUN:** Customer ko wahi pot mile jo photo me hai — warna return + bharosa khatam.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md (Photography); ~/MEMORY.md (pot-image generation approved track).
- **Status:** [IS ROUND ME — scene images round]

### R4.2 Image gate: PDF size match + independent checker + own-eyes — teeno ke bina image founder tak nahi
- **KYA:** Har image jo founder ko jaye, pehle (1) PDF size match, (2) independent checker, (3) Muse own-eyes check.
- **KAISA:** 5-pot pilot pehle, scale to 88 sirf founder haan par. Pilot approval ke bina kuch live nahi.
- **KYUN:** Set-of-3 size galti (2026-12-05) — bina check bheja gaya tha.
- **SOURCE:** ~/MEMORY.md (fix locked 2026-12-05).
- **Status:** [IS ROUND ME]

### R4.3 Placement types (har jagah ka image type alag)
- **KYA:** Hero scene, category tiles (4), product cards, PDP gallery, set/combo images, story/editorial, finder results.
- **KAISA:** PLACEMENT_MAP ke hisaab se har placement ka type + size + aspect ratio. Tile composites v2: Balcony/Desk/Living/Gifting tiles real pots ke saath.
- **KYUN:** Galat type ki image galat jagah = sasta feel + confusion.
- **SOURCE:** PLACEMENT_MAP_2026-12-05.md; TILE_COMPOSITES_V2_REPORT_2026-12-05.md.
- **Status:** [IS ROUND ME — tiles v2 bane hain, founder haan pending §10]

### R4.4 No-AI-look rule
- **KYA:** Kuch bhi AI-generated NAHI lagna chahiye; kuch generic nahi.
- **KAISA:** Natural daylight photography feel; real pot cutout; background realistic; checker AI-look audit kare (AI_LOOK_AUDIT_2026-12-02 precedent).
- **KYUN:** Founder universal rule (2026-11-27): creative kaam insaan ke haath ka laga hua.
- **SOURCE:** ~/AGENTS.md UNIVERSAL HONESTY + NO-AI-LOOK; AI_LOOK_AUDIT_2026-12-02.md.
- **Status:** [IS ROUND ME]

### R4.5 Image QA (marketplace-grade QC)
- **KYA:** Har image: spec, white/fill, colour, base-zone check.
- **KAISA:** Image QA Officer (builder se alag) check kare — aangan_image_qa skill.
- **KYUN:** Builder apni galti nahi pakadta.
- **SOURCE:** EXPERTISE_RESEARCH_2026-12-05.md; AANGAN_TEAM_SYSTEM_2026-12-03.md §9.1; ~/workspace/custom-skills/aangan_image_qa/SKILL.md.
- **Status:** [IS ROUND ME]

### R4.6 DAM / asset management — galat image galat product kabhi nahi
- **KYA:** Har image ka naam/SKU-link/version/rendition tracked.
- **KAISA:** DAM Librarian role; asset library index (IMAGE_AUDIT_2026-12-05 ke CSVs).
- **KYUN:** 88 products × kai images — bina system galti pakki.
- **SOURCE:** AANGAN_TEAM_SYSTEM_2026-12-03.md §9.1; ~/workspace/custom-skills/aangan_dam_asset_management/SKILL.md.
- **Status:** [IS ROUND ME]

### R4.7 Image SEO — filename/alt/schema/visual-search taiyaari
- **KYA:** Har image ka descriptive filename, alt text, schema.
- **KAISA:** Image SEO Specialist role — aangan_image_seo skill.
- **KYUN:** Google Images/visual search se free traffic.
- **SOURCE:** AANGAN_TEAM_SYSTEM_2026-12-03.md §9.1; ~/workspace/custom-skills/aangan_image_seo/SKILL.md.
- **Status:** [BAAD KA PHASE — listing round ke saath]

### R4.8 Composites founder haan ke bina live nahi
- **KYA:** Tile/scene composites site par tabhi jab founder haan de.
- **KAISA:** Pehle dikhao, haan lo, phir lagao.
- **KYUN:** Founder ka design control; bina haan deploy = purani galti repeat.
- **SOURCE:** ~/MEMORY.md (nothing live without pilot approval); TILE_COMPOSITES_V2_REPORT_2026-12-05.md.
- **Status:** [FOUNDER STEP]

---

## 5. Listing / catalogue

### R5.1 Listing structure per product
- **KYA:** Naam, price, size (PDF se), space tags, pot-only line, photos (approved only), description.
- **KAISA:** E-commerce Listing Expert role — aangan_ecommerce_listing skill. Har placement ka image type listing ke hisaab se.
- **KYUN:** Listing hi bechti hai — adhuri listing = no sale.
- **SOURCE:** LISTING_AUDIT_2026-12-05.md; AANGAN_TEAM_SYSTEM_2026-12-03.md §9.1; ~/workspace/custom-skills/aangan_ecommerce_listing/SKILL.md.
- **Status:** [IS ROUND ME]

### R5.2 Shop: search/sort/filters sirf verified attributes se
- **KYA:** Shop All 88 — filter by space/kind, search, sort.
- **KAISA:** Jo attribute verified nahi, us par filter nahi. Full UI states (empty/loading/error) copy + next action ke saath.
- **KYUN:** Galat filter = customer ko galat pot dikhega.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md (Shop + UI states).
- **Status:** [DONE — shop page live (Neon ke bina khaali)]

### R5.3 Visual merchandising — kya kahan dikhe
- **KYA:** Placement kram, category visibility, featured selection.
- **KAISA:** Visual Merchandiser role — aangan_visual_merchandising skill. "Bestsellers" bina sales data nahi.
- **KYUN:** Sahi pot sahi jagah = zyada sale; fake bestseller = jhooth.
- **SOURCE:** AANGAN_TEAM_SYSTEM_2026-12-03.md §9.1; ~/MEMORY.md (no fake Bestsellers).
- **Status:** [IS ROUND ME]

### R5.4 Sales copy — bechne wali bhasha, bina jhooth ke
- **KYA:** Product descriptions, hero copy, care guide.
- **KAISA:** aangan_sales_copy skill; banned words grep; koi fake claim nahi.
- **KYUN:** Copy bechti hai, jhooth bharosa todta hai.
- **SOURCE:** ~/workspace/custom-skills/aangan_sales_copy/SKILL.md.
- **Status:** [IS ROUND ME]

### R5.5 Merchandising + pricing display
- **KYA:** Set pricing transparent; saver rows me You-save pill; bina-data highlight nahi.
- **KAISA:** aangan_merchandising_pricing skill; offers par margin calc + approval, auto-discount kabhi nahi.
- **KYUN:** Saaf daam = bharosa; chhupa charge = cart abandon.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md (CRO + pricing); ~/workspace/custom-skills/aangan_merchandising_pricing/SKILL.md.
- **Status:** [DONE display; ₹699 ladder FOUNDER STEP §2.7]

### R5.6 Consumer psychology + UX research + CRO analytics (skills)
- **KYA:** Customer kyun khareedta hai, funnel kahan rukta hai — naap kar sudhaaro.
- **KAISA:** aangan_consumer_psychology, aangan_ux_research, aangan_cro_analytics skills; analytics events se data.
- **KYUN:** Andaze se nahi, data se sudhaar.
- **SOURCE:** ~/workspace/custom-skills/aangan_consumer_psychology/SKILL.md; aangan_ux_research; aangan_cro_analytics.
- **Status:** [BAAD KA PHASE — analytics live hone ke baad]

### R5.7 Retention/lifecycle — dobara khareed, points, referral
- **KYA:** Mitti Points, referral loop, repeat purchase.
- **KAISA:** aangan_retention_lifecycle skill; points backend me hai (30 points settled proven).
- **KYUN:** Naya customer mehenga, purana sasta.
- **SOURCE:** ~/workspace/custom-skills/aangan_retention_lifecycle/SKILL.md; MASTER_PLAN_2026-12-05.md §1.1.
- **Status:** [DONE backend; growth use BAAD KA PHASE]

---

## 6. Website pages & functionality

### R6.1 15 pages (map)
- **KYA:** index (Home), shop (88), product (PDP), finder (Pot Finder), cart (Cart+Checkout), track, account, help, about, terms, privacy, shipping, returns, admin, 404.
- **KAISA:** Har page ka kaam MASTER_PLAN §2.1 map me; customer journey: Home → Shop/Finder → Product → Cart → Checkout → Track/Account.
- **KYUN:** Poora safar ek website me — disconnected pages = founder reject (DESIGN_CORRECTION).
- **SOURCE:** MASTER_PLAN_2026-12-05.md §2.1; DESIGN_CORRECTION_2026-12-05.md (one-website navigation).
- **Status:** [DONE — 15 pages bane hain; repo me 15 HTML files]

### R6.2 Home: reference composition + below-fold sections complete
- **KYA:** Hero ("Where will your pot live?" direction), trust strip, 4 category cards, Featured Pots, saver/sets, story, homes/reviews, footer — full-page top-to-footer.
- **KAISA:** Hero screenshot akela saboot nahi; full-page screenshots mandatory (top, first screen, middle, final+footer).
- **KYUN:** Founder ke 3 checks: full-page screenshot, one-website navigation, real functionality.
- **SOURCE:** DESIGN_CORRECTION_2026-12-05.md; MASTER_DIRECTIVE_2026-12-05.md.
- **Status:** [DONE — complete-website-check screenshots exist]

### R6.3 PDP: gallery, real dimensions, size guide, contents/exclusions, shipping, replacement policy, qty, related
- **KYA:** Ek pot ki poori jaankari.
- **KAISA:** Card order: photo sabse badi + naam + size + price + Add. Size diagram quiet outline; specs value right + inches dusri line.
- **KYUN:** Customer bina sawaal ke faisla le sake.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md; MASTER_PLAN_2026-12-05.md §2.3/§3.1.
- **Status:** [DONE]

### R6.4 Pot Finder: 4-sawal quiz → top-3 + wajah
- **KYA:** Confused customer ke liye quiz jo asal catalogue se match de.
- **KAISA:** Real catalogue matches only; Saathi quiz me allowed (guide role).
- **KYUN:** 88 pots me choice mushkil — quiz faisla aasan karta hai.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §2.1; MASTER_DIRECTIVE_2026-12-05.md (CRO).
- **Status:** [DONE — finder.html live]

### R6.5 Cart + Checkout: guest, no hidden charges, no forced account
- **KYA:** Bag, set math auto, delivery charge yahin dikhe, order place.
- **KAISA:** Mascot shaant/hidden; shipping ₹59/₹149 consistent; COD disabled (guardrail); server price recalculation.
- **KYUN:** Chhupa charge/forced account = cart abandon; COD risk.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md; DESIGN_CORRECTION_2026-12-05.md (COD disabled); MASTER_PLAN_2026-12-05.md §1.2.
- **Status:** [DONE local proven — live Neon+gateway baki §7]

### R6.6 Sets of 3: verified combos, clear eligibility
- **KYA:** Set pricing sirf eligible configs par.
- **KAISA:** Set-incomplete nudge; bundle eligibility check server par.
- **KYUN:** Galat set math = loss ya customer dhokha.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md.
- **Status:** [DONE]

### R6.7 Track + Account: order code + phone → status; OTP sign-in, orders, Mitti Points
- **KYA:** Order ke baad ka safar.
- **KAISA:** OTP atomic consume (security fix R17); account me order history + points.
- **KYUN:** Customer ko "mera order kahan hai" ka jawab bina call ke mile.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §2.1/§1.2.
- **Status:** [DONE backend; live OTP provider baki §7]

### R6.8 Support pages: About/Contact/FAQ/Shipping/Returns/Broken-in-transit/Privacy/Terms/Care
- **KYA:** Legal + help pages simple English me.
- **KAISA:** Actual operations only — jo service hai hi nahi wo page par nahi.
- **KYUN:** Bharosa + legal zaroorat.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md.
- **Status:** [DONE — pages exist; legal details founder step §8]

### R6.9 Functionality sab kaam kare — decorative dead buttons nahi
- **KYA:** Nav, search, filters, sorting, wishlist, add-to-cart, quantity, price calc, bundle eligibility, checkout nav, login/registration, account, order history, footer links, campaign destinations, announcement dismissal.
- **KAISA:** Har button ka test; unconfigured backend = stated limitation, pretended nahi.
- **KYUN:** Dead button = tooti dukaan.
- **SOURCE:** DESIGN_CORRECTION_2026-12-05.md.
- **Status:** [DONE local — backend 215/215 PASS; live Neon gate]

### R6.10 Full UI states har flow me
- **KYA:** Nav/product/filters/cart/checkout/order ke loading/empty/error/success states copy + next action ke saath.
- **KAISA:** No-JS par content dikhe; offline graceful error; reduced-motion final state.
- **KYUN:** Customer kabhi atke nahi.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md; MASTER_PLAN_2026-12-05.md §1.2.
- **Status:** [DONE]

### R6.11 Admin: owner control (orders, catalogue, points, coupons, tickets)
- **KYA:** Sirf owner login se khule.
- **KAISA:** Admin login protected; catalogue/orders/points/coupons/tickets panels.
- **KYUN:** Owner ko dukaan chalane ka control chahiye.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §2.1.
- **Status:** [DONE local; live Neon baki]

### R6.12 Duplicate Product JSON-LD fix (M7)
- **KYA:** Product page par 2 JSON-LD blocks — ek karo.
- **KAISA:** Structured data validate (launch gate).
- **KYUN:** Duplicate schema = SEO confusion.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §1.3 M7.
- **Status:** [UNVERIFIED — fix confirm nahi mila is round me; checker verify kare]

---

## 7. Backend / integrations (Neon, payment, WhatsApp, analytics — plug-and-play)

### R7.1 Neon DATABASE_URL — #1 launch blocker
- **KYA:** Neon Postgres connection live site par.
- **KAISA:** Founder one-step guide (AANGAN_NEON_ONE_STEP_GUIDE_2026-12-02.md) follow karke DATABASE_URL Vercel env me.
- **KYUN:** Bina Neon live shop khaali, catalog API 500, orders save nahi hote — site bech hi nahi sakti.
- **SOURCE:** MASTER_PLAN_2026-12-05.md (header + §1.3); AANGAN_NEON_ONE_STEP_GUIDE_2026-12-02.md.
- **Status:** [FOUNDER STEP]

### R7.2 Backend proven: 215/215 PASS (local Postgres)
- **KYA:** Orders, points, admin, OTP, coupons.
- **KAISA:** Unit tests 23/23 fresh PASS. Asal order proven: AAN-MX9E435W-25433455D76D ₹1,199, 30 points settled, ticket bana.
- **KYUN:** Backend majboot hai — dobara mat todo.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §1.1.
- **Status:** [DONE local]

### R7.3 Payment gateway — plug-and-play, KYC founder step
- **KYA:** Online payment (UPI/cards) checkout par.
- **KAISA:** Gateway KYC founder karega; payment/shipping kabhi fake-live nahi bolna. COD disabled.
- **KYUN:** Bina payment order complete nahi; fake-live = jhooth.
- **SOURCE:** ~/MEMORY.md (payment/shipping never fake-live); DESIGN_CORRECTION_2026-12-05.md (COD disabled).
- **Status:** [FOUNDER STEP — gateway KYC]

### R7.4 WhatsApp — number + automation plug-and-play
- **KYA:** WhatsApp number customer support/order updates ke liye; automation design ready.
- **KAISA:** Founder ka connections number ([founder's personal number — redacted]) sirf test/agency — customer automation ke liye alag number chahiye. WhatsApp number founder decision pending.
- **KYUN:** Indian customer WhatsApp par hai; lekin personal number public nahi.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §1.3 (WhatsApp number pending); ~/TOOLS.md (connections number rule); WHATSAPP_AUTOMATION_DESIGN_2026-11-13.md.
- **Status:** [FOUNDER STEP]

### R7.5 Analytics — privacy-conscious, events list
- **KYA:** Analytics events (view/add/cart/order) privacy ke saath.
- **KAISA:** Default Umami (cookieless); GA4 sirf Ads wale client ke liye; fake ID kabhi nahi. Hooks bane hain (analytics-hooks-2026-12-05).
- **KYUN:** Data se sudhaar; fake ID = jhootha data.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md (Analytics); ~/AGENTS.md WEBSITE LAUNCH GATE; ANALYTICS_HOOKS_REPORT_2026-12-05.md.
- **Status:** [DONE hooks; live config BAAD KA PHASE]

### R7.6 Security: server-side validation, no exposed secrets, backups/logging
- **KYA:** OTP atomic consume, upload whole-file check, fileRef allowlist, price cap ₹10,000.
- **KAISA:** BugHunter skills sirf apne product par (defensive). CRON_SECRET founder step.
- **KYUN:** Customer data + paisa — security me samjhota nahi.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §1.2/§1.3; ~/AGENTS.md BUGHUNTER SKILLS RULE.
- **Status:** [DONE fixes; CRON_SECRET FOUNDER STEP]

### R7.7 SEO: unique URLs, metadata, product schema, canonical, sitemap, robots
- **KYA:** Har page ka SEO pack.
- **KAISA:** Launch gate par validate; sitemap + Search Console submit launch par.
- **KYUN:** Google se free customer.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md (Architecture/SEO); ~/AGENTS.md LAUNCH GATE.
- **Status:** [DONE basics; Search Console BAAD KA PHASE (launch par)]

### R7.8 Architecture: existing repo inspect pehle, functioning parts rewrite nahi
- **KYA:** Reusable components; free/OSS-first; har dependency reported (purpose, licence, maintenance, security, alternative) + verified before use.
- **KAISA:** GitHub repo decision founder pending (§10).
- **KYUN:** Kaam karta code todna = waste; unverified library = risk.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md.
- **Status:** [DONE process; GitHub repo FOUNDER STEP]

### R7.9 Deploy: sirf existing V2 link, sirf founder haan par, single deployer
- **KYA:** Deploy https://aangan-store-v2.vercel.app par hi.
- **KAISA:** Naya link/project nahi. Deploy se pehle: build + independent check + measured gate.
- **KYUN:** Do links = confusion; bina check deploy = purani galtiyan.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §Rules; ~/MEMORY.md.
- **Status:** [FOUNDER STEP — har deploy par haan]

---

## 8. Legal / compliance (DPDP, GST, policies)

### R8.1 Legal details: GSTIN / grievance officer / seller details
- **KYA:** Website par seller identity, GSTIN, grievance contact.
- **KAISA:** Founder details dega; tab tak pages me placeholder nahi — jo hai wahi sach.
- **KYUN:** E-commerce rules (Consumer Protection E-Commerce Rules) — seller details mandatory.
- **SOURCE:** MASTER_PLAN_2026-12-05.md §1.3 (legal details pending).
- **Status:** [FOUNDER STEP]

### R8.2 DPDP cookie consent
- **KYA:** Cookie consent banner (DPDP duties 13 May 2027 se sakht).
- **KAISA:** Cookieless analytics (Umami) default se risk kam; consent jahan cookies hon.
- **KYUN:** Kanoon + bharosa.
- **SOURCE:** ~/AGENTS.md WEBSITE LAUNCH GATE (DPDP cookie consent).
- **Status:** [BAAD KA PHASE — launch se pehle]

### R8.3 Policies: Privacy / Terms / Shipping / Returns / Broken-in-transit
- **KYA:** Simple English policy pages, actual operations ke hisaab se.
- **KAISA:** Replacement policy PDP par bhi dikhe.
- **KYUN:** Customer ka haq + legal cover.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md.
- **Status:** [DONE pages; founder legal details ke baad final]

### R8.4 Form protection: honeypot + Turnstile (backend live par)
- **KYA:** Spam/bot protection forms par.
- **KAISA:** Backend live hote hi lagao.
- **KYUN:** Fake orders/spam roko.
- **SOURCE:** ~/AGENTS.md WEBSITE LAUNCH GATE.
- **Status:** [BAAD KA PHASE — Neon live ke saath]

### R8.5 Safe-area insets har sticky bar par; input font ≥16px
- **KYA:** iPhone Safari bar ke neeche controls nahi chhupne chahiye; input ≥16px (iOS zoom band).
- **KAISA:** CSS env(safe-area-inset-*) + font-size check gate me.
- **KYUN:** Founder ka phone iPhone 15 Safari — wahi asal test hai.
- **SOURCE:** ~/AGENTS.md LAUNCH GATE; ~/TOOLS.md (iPhone 15 Safari).
- **Status:** [DONE — gate me check]

### R8.6 No fake claims (legal + honesty)
- **KYA:** No fake reviews/ratings/discounts/stock/urgency/bestseller.
- **KAISA:** Copy + data dono par gate.
- **KYUN:** ASCI/Consumer Protection risk + bharosa.
- **SOURCE:** MASTER_DIRECTIVE_2026-12-05.md; MASTER_PLAN_2026-12-05.md §Rules.
- **Status:** [DONE]

---

## 9. Team & process (builder≠checker, gates, roles)

### R9.1 Builder ≠ Checker — independent check har round
- **KYA:** Jo banaye, wahi check nahi karega. Alag check team/agent verify karega.
- **KAISA:** artifact.inspect (repair_authorized=false) ya independent subagent jo khud kholkar dekhe. Result founder ko tabhi jab independent report aa jaye.
- **KYUN:** Aangan incident (2026-11-30): builder ke "sab pass" par bharosa galat nikla.
- **SOURCE:** ~/AGENTS.md INDEPENDENT CHECK RULE (2026-11-30).
- **Status:** [DONE — process lagu]

### R9.2 Guardian Angel + Devil's Advocate (har bade kaam me)
- **KYA:** Guardian: independent oversight, bina proof "done" veto. Devil's Advocate: kaam par hamla — todne ki koshish, edge cases.
- **KAISA:** Multi-agent kaam se pehle coordination errors ki list + guards; single-deployer.
- **KYUN:** Founder order 2026-12-03 — upar-upar se kuch nahi.
- **SOURCE:** ~/AGENTS.md GUARDIAN + DEVIL'S ADVOCATE RULE (2026-12-03).
- **Status:** [DONE — process lagu]

### R9.3 5-Thing Agent Pack (bina pack agent ko kaam nahi)
- **KYA:** Har agent/subagent ko pehle: (1) Context (2) Orchestration (3) Evaluation (4) Guardrails (5) Human Oversight.
- **KAISA:** Task brief me paanchon likho.
- **KYUN:** Founder order 2026-12-05 — "ye jitne bhi paanchon cheezein, ye sab provide karao us har agent ko."
- **SOURCE:** ~/AGENTS.md 5-THING AGENT PACK RULE (2026-12-05).
- **Status:** [DONE — process lagu]

### R9.4 3-Pause Gate + Bar Raiser veto + Andon Cord + Jidoka gates
- **KYA:** Sign In (build se pehle) → Time Out (deploy se pehle) → Sign Out (handover se pehle). Bar Raiser NO-SHIP veto (sirf founder override). Andon Cord: defect dikha to halt. Jidoka: automated checks (tests, parity, banned-words, naam-grep, numbers triple-match, link check) delivery se pehle khud roke.
- **KAISA:** Har bade round me teeno pauses documented.
- **KYUN:** Jad kamzori: "khatam karne ki jaldi, verify baad me" — ye system usi ka ilaaj hai.
- **SOURCE:** ~/AGENTS.md SELF-IMPROVEMENT SYSTEM (2026-12-03).
- **Status:** [DONE — process lagu]

### R9.5 User-Test Verification (real user bankar test)
- **KYA:** "Ready/done" se pehle asli user bankar test: main flow end-to-end, har button, phone width, galtiyan severity ke saath. Roles: customer, frontend dev, backend dev, UI/UX designer, QA, SEO, security, content, admin/owner, support.
- **KAISA:** Role list Muse banayega (founder ko poochna nahi). Current score 8.8/10 (USER_TEST_REBUILD_2026-12-05), 2 HIGH defects khule.
- **KYUN:** Founder order 2026-11-30 — bina user-test "done" nahi.
- **SOURCE:** ~/AGENTS.md USER-TEST VERIFICATION RULE; MASTER_PLAN_2026-12-05.md §1.1.
- **Status:** [IS ROUND ME — 2 HIGH defects fix baki]

### R9.6 Team structure (Aangan separate team)
- **KYA:** 17 departments, 231 mistake entries; naye roles (2026-12-05): Photo Compositor, Image QA Officer, DAM Librarian, Visual Merchandiser, Image SEO Specialist, Listing Expert.
- **KAISA:** AANGAN_TEAM_SYSTEM + SEPARATE_TEAM_ROSTER ke hisaab se; Verification Officer (Human Verification) standing role (2026-11-13).
- **KYUN:** Kaam banta hua = koi part miss nahi.
- **SOURCE:** AANGAN_TEAM_SYSTEM_2026-12-03.md (+ §9 update 2026-12-05); AANGAN_SEPARATE_TEAM_ROSTER.md.
- **Status:** [DONE — roster documented]

### R9.7 12 Aangan skills (har skill ka kaam)
- **KYA:** aangan_consumer_psychology, aangan_cro_analytics, aangan_dam_asset_management, aangan_ecommerce_listing, aangan_image_qa, aangan_image_seo, aangan_merchandising_pricing, aangan_photo_compositing, aangan_retention_lifecycle, aangan_sales_copy, aangan_ux_research, aangan_visual_merchandising.
- **KAISA:** Skill file padhkar kaam karo; skill "proven" tabhi jab pilot/test se proven; review date rakho.
- **KYUN:** Har kaam expert level — generic output reject (founder rule).
- **SOURCE:** ~/workspace/custom-skills/aangan_*/SKILL.md (12 files); ~/AGENTS.md TOP-NOTCH RULE.
- **Status:** [DONE — skills exist; amendments sirf founder haan par]

### R9.8 Research-first validation
- **KYA:** Jawab sirf memory/cache se nahi — domain deconstruction + bahar research (official sources, benchmarks, GitHub real pages stars/licence/activity, ulta case), mistakes list, phir validate karke jawab sources ke saath.
- **KAISA:** Coverage checklist research se pehle; 14 dimensions tick.
- **KYUN:** SaaS team list incident (2026-12-01) — bina research list galat nikli.
- **SOURCE:** ~/AGENTS.md RESEARCH-FIRST + COMPLETE-RESEARCH COVERAGE RULES.
- **Status:** [DONE — process lagu]

### R9.9 REELS reference learnings
- **KYA:** Founder ke bheje reels se seekhe gaye design/UX points (REELS_REFERENCE_2026-12-03) — jo lagu ho wo apply, jo na ho wo saaf bolo.
- **KAISA:** Reel ideas ko benchmark ke roop me rakho, copy nahi.
- **KYUN:** Founder reels bhejta hai seekhne ke liye; reference se seekhna hai, copy nahi.
- **SOURCE:** REELS_REFERENCE_2026-12-03.md; ~/AGENTS.md (reels study rule).
- **Status:** [DONE — reference saved]

### R9.10 Same-turn MD update + Rule Broadcast
- **KYA:** Naya rule/trick mile to usi turn sahi MD file me update + active chats ko broadcast.
- **KAISA:** Kaam ke rules → AGENTS.md; project ki baat → project STATUS/decisions; reusable workflow → custom skill.
- **KYUN:** Der se update = bhoolna = galti.
- **SOURCE:** ~/AGENTS.md SAME-TURN MD UPDATE + RULE BROADCAST (2026-12-05).
- **Status:** [DONE — process lagu]

### R9.11 Honesty gates: no lie, verify first, UNVERIFIED saaf
- **KYA:** Jo verify nahi hua wo daava nahi; "ho gaya" bina QA checklist ke nahi; numbers words+digits+math triple-match.
- **KAISA:** Pre-claim checklist jawab me dikhao.
- **KYUN:** Founder gates (2026-11-29): jhooth kabhi nahi, unverified deliver nahi.
- **SOURCE:** ~/AGENTS.md FOUNDER GATES + PRE-CLAIM GATE + CONFIRMATION RULE.
- **Status:** [DONE — process lagu]

### R9.12 Discovery/Execution discipline (plan pehle, build baad me)
- **KYA:** Pehle study + mapping + plan, founder haan, phir phase-by-phase build.
- **KAISA:** MASTER_PLAN hi iska saboot hai; DISCOVERY_EXECUTION_REPORT ke hisaab se discovery pehle.
- **KYUN:** Founder order 2026-12-05 02:05: "galat-galat bana ke waste kar rahe ho."
- **SOURCE:** MASTER_PLAN_2026-12-05.md (founder order); DISCOVERY_EXECUTION_REPORT_2026-12-05.md.
- **Status:** [DONE — ye master file usi ka hissa hai]

---

## 10. Founder decisions pending (founder step list)

| # | Decision | Kyun zaroori | Source | Status |
|---|---|---|---|---|
| F1 | Neon DATABASE_URL lagana | Bina iske shop khaali, orders save nahi | MASTER_PLAN §1.3; NEON_ONE_STEP_GUIDE | [FOUNDER STEP] |
| F2 | 67 product names | Naam bina listing adhuri | MASTER_PLAN §1.3 | [FOUNDER STEP] |
| F3 | ₹699 saver-ladder haan/na | Pricing founder ka faisla | MASTER_PLAN §Rules; MEMORY | [FOUNDER STEP] |
| F4 | Set-of-3 ₹899 vs ₹1,199 | Do jagah alag daam | §2.6 is file | [FOUNDER STEP] |
| F5 | Payment gateway KYC | Bina gateway online payment nahi | §7.3 is file | [FOUNDER STEP] |
| F6 | Tile/scene composites haan | Bina haan live nahi | TILE_COMPOSITES_V2_REPORT; MEMORY | [FOUNDER STEP] |
| F7 | Deploy haan (har deploy par) | Gate fixes local hain, live nahi | MASTER_PLAN §Rules | [FOUNDER STEP] |
| F8 | Lenis/GSAP rakhein ya hatayein | Animation weight vs feel | ANIMATION_PREMIUM; MASTER_PLAN §1.1 | [FOUNDER STEP] |
| F9 | Header final pick | Fresh B laga hai, final pick baki | MASTER_PLAN §1.3 | [FOUNDER STEP] |
| F10 | Mascot saucer/tray final roop | Locked asset ka ek detail | MASTER_PLAN §1.3 | [FOUNDER STEP] |
| F11 | Seed-packet claim haan/na | Claim = vaada | MASTER_PLAN §1.3 | [FOUNDER STEP] |
| F12 | Legal details (GSTIN/grievance/seller) | E-commerce rules mandatory | MASTER_PLAN §1.3 | [FOUNDER STEP] |
| F13 | WhatsApp number (customer-facing) | Personal number public nahi | MASTER_PLAN §1.3; TOOLS.md | [FOUNDER STEP] |
| F14 | GitHub repo (haan/na, kaunsa) | Code backup/collab | MASTER_PLAN §1.3 | [FOUNDER STEP] |
| F15 | CRON_SECRET set karna | Cron security | MASTER_PLAN §1.3 | [FOUNDER STEP] |
| F16 | 5-pot pilot haan → 88 scale | Image generation scale gate | MEMORY (pilot approval) | [FOUNDER STEP] |

---

## 11. Phases / roadmap

### Phase 0 — Done (proven)
- Full-stack store 15 pages, backend 215/215, unit 23/23, premium frontend live (dee1610), benchmark placement audit 11/12 fix live. **Source:** MASTER_PLAN §1.1. [DONE]

### Phase 1 — Is round (Scene Images + Listing + Premium)
- Scene images (compositing, 5-pot pilot → founder haan → scale), listing completion (67 naam founder se), premium elements deploy-ready karna, measured gate + independent check. **Source:** founder order 2026-12-05 17:26 (ye task); EXPERTISE_RESEARCH_2026-12-05.md. [IS ROUND ME]

### Phase 2 — Launch-ready (founder steps ke baad)
- Neon live → shop bhari; gateway KYC → payment live; legal details; DPDP consent; form protection; Launch Gate full pass; Search Console submit. **Source:** MASTER_PLAN §1.3 blockers; AGENTS.md LAUNCH GATE. [FOUNDER STEP + BAAD KA PHASE]

### Phase 3 — Growth (launch ke baad)
- Analytics data se CRO, retention/referral loops, image SEO/visual search, A/B tests (real data par hi), WhatsApp automation full. **Source:** MASTER_DIRECTIVE (Analytics/CRO); skills §5.6–5.7. [BAAD KA PHASE]

### Roadmap rule
- Har phase: plan → founder haan → build → independent check → measured gate → deploy (founder haan). Phase skip nahi. **Source:** MASTER_PLAN (founder order 02:05). [DONE — process]

---

## 12. AUDIT — current site vs is master list (2026-12-05)

**Audit method:** Local repo `aangan-store/` (HEAD: premium-elements commits, working tree me styles.css/finder.html/index.html modified + img/scenes/ untracked — scene round chal raha hai) + live site state MASTER_PLAN/DEPLOY reports se. Jo is round me khud verify nahi hua = UNVERIFIED.

| Req | Verdict | Saboot |
|---|---|---|
| R1.1 Brand+tagline | MATCH | Live header; STATUS 2026-12-02 |
| R1.2 Saathi locked | MATCH | Locked assets site par; checkout shaant (MASTER_PLAN §1.2) |
| R1.3 Personal name nahi | MATCH | Copy me naam nahi (grep har round mandatory) |
| R1.4 English-only | MATCH | Toggle hata, English live (STATUS) |
| R1.5 Premium tokens | MATCH | DESIGN_TOKENS.md + styles.css |
| R1.6 Banned words | MATCH | Copy clean (MASTER_PLAN §1.2) |
| R2.1 Sirf 88 asli | MATCH | User-test confirm (MASTER_PLAN §1.2) |
| R2.2 Pot-only line | MATCH | Home/shop/product/cart/footer (§1.2) |
| R2.3 Sizes PDF se | MATCH | Data PDF-based; gate §4 |
| R2.4 Price ₹450/sets | MATCH | Math verified (§1.2) |
| R2.5 ₹300 conflict | MATCH (₹450 jeeta) | MASTER_PLAN §Rules; RULE_BOOK doc fix baki |
| R2.6 Set ₹1,199 vs ₹899 | PARTIAL | Live ₹1,199; ₹899 founder decision baki |
| R2.7 ₹699 ladder | MISS (by design) | Approval pending, apply nahi |
| R2.8 67 naam | MISS | Founder step |
| R2.9 Product Truth DB | PARTIAL | Schema/data hai; Neon live nahi |
| R2.10 8 spaces | MATCH | Categories live |
| R2.11 Gifting no-packaging | MATCH | Copy me claim nahi |
| R2.12 Seed/saucer | MISS | Founder decisions |
| R3.1 Built design final | MATCH | 06:30 order; built design hi direction |
| R3.2 Exact-format conflict | MATCH (06:30 jeeta) | MEMORY supersede note |
| R3.3 Design-first | MATCH (process) | AGENTS.md rule |
| R3.4 Premium bar | PARTIAL | Premium commits local; live par purane elements (founder: "cheap") |
| R3.5 Measured gate | PARTIAL | f229039 local PASS; deploy pending |
| R3.6 Phone auditor | MATCH (process) | AGENTS.md rule |
| R3.7 Benchmarks | MATCH | MASTER_PLAN §3.1 documented |
| R3.8 Hero fold | PARTIAL | Fix local; live dee1610 par kat sakta hai |
| R3.9 Header pick | PARTIAL | Fresh B laga; final pick baki |
| R3.10 GSAP+Lenis | PARTIAL | Built + checker PASS; keep/remove baki |
| R3.11 Responsive | MATCH | Gate checks |
| R3.12 20-fixes/Launch gate | PARTIAL | Launch gate full pass launch par hoga |
| R3.13 No text/SKU | MATCH | Copy/images clean |
| R4.1 Identity compositing | PARTIAL | Pilot bana; scene round chal raha (img/scenes/ untracked) |
| R4.2 Image gate (PDF+checker+eyes) | PARTIAL | Process locked; har image par apply ho raha |
| R4.3 Placement types | PARTIAL | Tiles v2 bane; haan baki |
| R4.4 No-AI-look | PARTIAL | Audit precedent hai; scene round me check |
| R4.5 Image QA | PARTIAL | Role bana; round me apply |
| R4.6 DAM | PARTIAL | Index CSVs hain; full system round me |
| R4.7 Image SEO | MISS | Baad ka phase |
| R4.8 Composites haan | MISS | Founder step |
| R5.1 Listing structure | PARTIAL | Audit hua; 67 naam baki |
| R5.2 Shop filters | MATCH (local) | Live Neon ke bina khaali |
| R5.3 Merchandising | PARTIAL | Round me |
| R5.4 Sales copy | PARTIAL | Round me |
| R5.5 Pricing display | MATCH | Saver rows live; ladder baki |
| R5.6 Psychology/CRO | MISS | Analytics live ke baad |
| R5.7 Retention/points | MATCH (backend) | 30 points settled proven |
| R6.1 15 pages | MATCH | Repo me 15 HTML |
| R6.2 Home complete | MATCH | Full-page screenshots exist |
| R6.3 PDP | MATCH | MASTER_PLAN §2.3 |
| R6.4 Pot Finder | MATCH | finder.html |
| R6.5 Cart/checkout | PARTIAL | Local proven; live payment baki |
| R6.6 Sets eligibility | MATCH | Server check |
| R6.7 Track/Account OTP | PARTIAL | Backend done; live provider baki |
| R6.8 Support pages | MATCH | Pages exist |
| R6.9 Functionality | PARTIAL | 215/215 local; live Neon gate |
| R6.10 UI states | MATCH | No-JS/offline/reduced-motion (§1.2) |
| R6.11 Admin | PARTIAL | Local done; live Neon baki |
| R6.12 JSON-LD duplicate | UNVERIFIED | M7 fix confirm nahi — checker verify kare |
| R7.1 Neon | MISS | #1 blocker, founder step |
| R7.2 Backend 215/215 | MATCH (local) | MASTER_PLAN §1.1 |
| R7.3 Payment gateway | MISS | KYC founder step |
| R7.4 WhatsApp | MISS | Number founder step |
| R7.5 Analytics | PARTIAL | Hooks bane; live config baki |
| R7.6 Security | PARTIAL | Fixes done; CRON_SECRET baki |
| R7.7 SEO | PARTIAL | Basics done; Search Console launch par |
| R7.8 Architecture/deps | MATCH (process) | Directive lagu |
| R7.9 Deploy discipline | MATCH (process) | V2 link only, haan par |
| R8.1 Legal details | MISS | Founder step |
| R8.2 DPDP consent | MISS | Launch se pehle |
| R8.3 Policies | PARTIAL | Pages hain; details ke baad final |
| R8.4 Honeypot+Turnstile | MISS | Backend live ke saath |
| R8.5 Safe-area/16px | MATCH | Gate check |
| R8.6 No fake claims | MATCH | §1.2 confirm |
| R9.1–R9.12 Process | MATCH (process) | Rules documented + lagu; user-test 2 HIGH defects khule (R9.5 PARTIAL) |

**Audit nishkarsh:** Backend + design direction + honesty gates MATCH hain. Sabse bade MISS teen hain — Neon (F1), payment KYC (F5), legal details (F12) — teeno founder steps, code se bahar. PARTIAL zyadatar "local done, deploy/live baki" hain. Ek UNVERIFIED: R6.12 JSON-LD.

---

## 13. Summary table (section → ginti)

| Section | Kul | DONE | IS ROUND ME | FOUNDER STEP | BAAD KA PHASE | UNVERIFIED |
|---|---|---|---|---|---|---|
| 1. Brand & identity | 6 | 6 | 0 | 0 | 0 | 0 |
| 2. Product/data sach | 12 | 8 | 0 | 4 | 0 | 0 |
| 3. Design/UI-UX | 13 | 9 | 2 | 2 | 0 | 0 |
| 4. Images/photos | 8 | 0 | 6 | 1 | 1 | 0 |
| 5. Listing/catalogue | 7 | 3 | 3 | 0 | 1 | 0 |
| 6. Website pages & functionality | 12 | 9 | 0 | 0 | 0 | 1 (+2 partial-live) |
| 7. Backend/integrations | 9 | 3 | 0 | 4 | 2 | 0 |
| 8. Legal/compliance | 6 | 3 | 0 | 1 | 2 | 0 |
| 9. Team & process | 12 | 11 | 1 | 0 | 0 | 0 |
| 10. Founder decisions | 16 | 0 | 0 | 16 | 0 | 0 |
| 11. Phases/roadmap | 4 | 2 | 1 | 0 | 1 | 0 |
| **KUL** | **105** | **54** | **13** | **28** | **7** | **1** |

(Section 6 ke 2 "partial-live" DONE me gine gaye hain kyunki local proven hain; live hona §7 ke founder steps par nirbhar hai.)

---

## 14. Is round ke builder/checker ke liye checklist (Scene Images + Listing + Premium)

**Builder (scene images):**
- [ ] Sirf 88 asli pots ke exact cutouts; pot identity (shape/rim/base/pattern/colour) unchanged — R4.1
- [ ] Har image se pehle PDF size match — R4.2
- [ ] 5-pot pilot pehle; 88 scale sirf founder haan par — R4.2/F16
- [ ] No text on pot image; no SKU — R3.13
- [ ] No-AI-look: natural daylight feel, realistic background — R4.4
- [ ] Placement type PLACEMENT_MAP ke hisaab se (hero/tile/card/PDP/set/story) — R4.3
- [ ] DAM naam/SKU-link/version har image par — R4.6
- [ ] Pot-only line jahan pot dikhe — R2.2

**Builder (listing):**
- [ ] Naam/price/size(PDF)/space-tags/description har product — R5.1 (67 naam founder se — F2)
- [ ] Sirf verified attributes par filters — R5.2
- [ ] Banned words grep (handmade/Jaipur/Garden/fake claims) — R1.6/R8.6
- [ ] Set eligibility + pricing math server-verified — R6.6/R2.4

**Builder (premium):**
- [ ] Element-Necessity Question har element par — R3.4
- [ ] Benchmarks: 8pt grid, 16px margins, ≥44 tap, ≥16 body/input — R3.7
- [ ] Hero CTA Safari fold ke andar (360/393/430) — R3.8
- [ ] Saathi locked assets hi; checkout shaant — R1.2

**Checker (builder se alag):**
- [ ] PDF size match dobara verify — R4.2
- [ ] Identity check: cutout vs original photo side-by-side — R4.1
- [ ] AI-look audit — R4.4
- [ ] Image QA: spec/fill/colour/base-zone — R4.5
- [ ] Measured Visual Gate 360/393/430 + Safari fold — R3.5
- [ ] 20-Fixes gate + banned-word grep + link check — R3.12
- [ ] JSON-LD duplicate verify (R6.12 UNVERIFIED band karo)
- [ ] User-test: customer + designer + developer + owner nazar — R9.5
- [ ] Guardian veto ready; bina saboot "done" nahi — R9.2

**Founder ko dikhane se pehle:** PDF match ✓ + checker report ✓ + own-eyes ✓ — teeno ke bina image founder tak nahi (R4.2).

---

*File banayi: 2026-12-05. Agla update: naya round/decision aaye to yahin add karo (date + source). Deploy is file se nahi hota — deploy sirf founder haan par (R7.9).*
