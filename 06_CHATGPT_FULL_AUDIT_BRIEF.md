# AANGAN — Full Audit Brief for ChatGPT (2026-12-10)

You are auditing AANGAN, a premium Indian terracotta-pots e-commerce brand.
Audit it like a top-2% team: e-commerce UX/CRO, frontend design, backend/security,
SEO/content, operations/automation/AI. Deep-research benchmarks where needed.
Do not accept claims without evidence in the repo/live site; mark UNVERIFIED what
you cannot verify. Output: (1) what is broken/not working, (2) what is missing,
(3) what exists but needs improvement, (4) automations + where AI should be used,
(5) priority order (P0/P1/P2) with exact fixes. Everything must reach top-notch
level — missing things must be designed at top level, not patched average.

## Links (open these)
- Live website (old build live): https://aangan-store-v2.vercel.app
- This repo (public only for this audit; private after): https://github.com/deekshantsharma2004-wq/aangan-audit
- Screenshots gallery (44: 22 phone 393px + 22 laptop 1280px, captions): README.md gallery + screenshots/CAPTIONS.md
- All 88 products (categories, real prices ₹450–₹900, sizes, 511 photo paths): 02_PRODUCTS_88.md
- Direction/brand/rules: 03_DIRECTION_BRAND_AND_RULES.md
- True status 2026-12-10: 05_STATUS_2026-12-10.md
- Aim/goal/operations: 00_AIM_GOAL_AND_OPERATIONS.md · Overview/architecture: 01_PROJECT_OVERVIEW.md
- Code (live commit 57adb51 text files, secrets removed): code/ · Docs: docs/

## Brand + non-negotiable rules
- "Apna Aangan, Apni Mitti." 88 real terracotta pot designs only, real photos only.
  No AI/stock/lookalike pot ever. Mascot Saathi = locked assets only.
- Pots only: plant/soil/saucer/stand NOT included — site must say so plainly.
- Final design direction = built design: cream/earthy, premium typography, minimal,
  Saathi scale as built, 4 space cards (Balcony/Desk/Living Room/Gifting), green accents,
  same look on mobile. Visual identity changes only with founder approval.
- No fake bestsellers/reviews/sales claims. Gifting tile must not promise gift packaging.
- Payment/shipping never fake-live. Deploy only on founder approval after independent check.

## Every section / department to audit (none skipped)
Customer site: Home hero ("Where will your pot live?"), trust strip (88 designs · From ₹450 ·
Sets of 3 ₹1,199), Featured Pots, Pot Finder (4 taps), Shop by kind (8 categories:
Painted & Patterned 19, Ribbed & Textured 19, Sets of 2: 13, Bottle Vases 9,
Decor Vases & Cutwork 9, Matka Bowls & Classic 8, Black & Gold 6, Handi 5),
Shop by space, How ordering works, From clay to your home (story), In real homes,
First soak ritual, Reviews (empty-honest state), Mitti letters newsletter, footer.
Pages: Shop all, Collection, Product detail, Shelf Builder, Cart (empty + with item),
Checkout form, Account (OTP signed-out), Order tracking (guest), About, Help,
Shipping, Returns, Terms, Privacy, 404, product-not-found, search-no-result.
Behind the site: Admin (V64 in mega round, not deployed), catalogue/stock, orders,
customers, reports, settings, backend/API, database (Neon live, 88 products + 511 images),
auth/OTP, payments (NOT live — KYC pending), shipping/dispatch (manufacturer agreement
not activated), WhatsApp/connect-ready integrations, analytics/UTM, SEO/AEO, performance
(cart CLS 0.708 open; Lighthouse/INP UNVERIFIED), accessibility, security
(backend audit 2026-12-06: 11 HIGH / 30 MED — docs/BACKEND_AUDIT_2026-12-06.md),
legal/compliance (seller/grievance details pending from founder — never invented),
content/copy, photography system (511 real photos; 5 photo pilots not on site),
pricing (bundles Set of 3 ₹1,199 / 4 ₹1,599 / 5 ₹1,999; saver ladder NOT applied),
retention/lifecycle, support ("24/7" claim vs honest email-support decision pending).

## True status (do not upgrade beyond evidence)
- Mega round complete but NOT deployed (website upgrade, Admin V64, connect-ready,
  ideas, photo pilots). Live site = old build. Preview deploy + Hero pick pending founder.
  Hero D recommended; fix first: laptop black card behind Saathi, phone CTA below fold.
- Payment cannot be taken online yet (KYC pending). Real iPhone Safari check pending.
- Product photos: 88 real hero photos (one per product) ARE in repo under photos-88/
  (verified 88 files, 2026-12-10). Remaining 511 catalogue image paths are listed in
  02_PRODUCTS_88.md; full 511 binaries are not all in repo. Screenshots: screenshots/phone
  + screenshots/laptop (22+22, captions in screenshots/CAPTIONS.md; rendered 2026-12-07
  from exact live commit — fresh live-domain capture was blocked by sandbox egress,
  so do not claim they are fresh live captures).

## What we want from you
For every section/department above: broken? missing? weak? — with evidence
(file/page/screenshot), severity, exact top-level fix, and what "done + verified"
looks like. Plus: automations map (order, dispatch, support, marketing, analytics),
AI use map (where AI genuinely helps vs where it must NOT be used — e.g. never fake
pot photos/reviews), and a sequenced build order we can execute without re-asking.
Challenge weak ideas directly. One researched recommendation beats ten weak options.
