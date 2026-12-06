# Screenshot Captions — Aangan Audit Pack (2026-12-07)

**How these were captured:** rendered locally from the exact live commit `57adb51` with a freshly migrated + seeded local Postgres (identical code and seed data to production), because the sandbox browser could not reach the production URL through its egress proxy. Production URL: https://aangan-store-v2.vercel.app
**Devices:** `phone/` = 393×852 CSS px (iPhone-class), `laptop/` = 1280×800 CSS px. All are full-page captures except `01b` (viewport-only hero) and `06` (element capture). Sticky headers/bars appear mid-page in full-page captures — that is a capture artifact, not a layout bug.
**Count:** 22 phone + 22 laptop = 44 screenshots. Console errors during capture: one 404 resource (expected — the 404 test pages).

| File | Screen | What it shows / what to audit |
|---|---|---|
| `01-home.png` | Homepage (full page) | Hero ("Where will your pot live?" + Saathi), 4 space tiles (Balcony/Desk/Living Room/Gifting), trust strip (88 designs · From ₹450 · Sets of 3 at ₹1,199), pot-only line, Featured Pots carousel, Shelf Builder, story/care sections, newsletter, footer. |
| `01b-home-hero-viewport.png` | Homepage hero only | First-screen impression. Phone: hero + tiles + trust strip in first screen. Laptop: note the large empty hero area (known audit finding, fix in running mega round). |
| `02-shop-all.png` | Shop (all 88 designs) | Search box, Kind/Space filters, sort, product grid with photo-shaped frames (contain — pot never cropped), name, size "as printed", pot-only line, price, Add. |
| `03-collection-black-gold.png` | Collection page | One of 8 collection routes (`/c/black-gold`) — same grid system, collection heading. |
| `04-product-detail.png` | Product detail (Ember Handi, ₹900) | Gallery with thumbnails, pot-only disclosure under gallery, category chip, description, quantity, Add to Cart, server total, Mitti Points earn line, specs table (size as printed, material, colour, MRP incl. taxes), honest "no online payment is taken on this site yet", care accordion, size diagram ("drawn only from the size printed in the catalogue"), Pairs well with, More in Handi Pots, footer. |
| `05-pot-finder.png` | Pot Finder — step 1 | Guided quiz start: choose your space (photo tiles). |
| `05b-pot-finder-step2.png` | Pot Finder — step 2 | After first answer: next question screen. |
| `05c-pot-finder-step3.png` | Pot Finder — step 3 | After second answer: preferences/recommendations flow. |
| `06-shelf-builder.png` | Shelf Builder (homepage section) | "Build your shelf" — 5 empty slots, design picker row, honest empty message, Add shelf to cart (disabled while empty), Clear shelf. Saver-set prices apply in cart; sets ship free. |
| `07-cart-empty.png` | Cart — empty state | Premium state-card empty state with Saathi, Continue Shopping path. |
| `08-cart-with-item-and-checkout-form.png` | Cart with 1 item + checkout | Ember Handi ₹900 ×1, qty controls, Remove, delivery choices (Pickup Free / Local ₹59 per pot / India ₹149 per pot), "Before you order — please check" honesty checklist (pot only, size as printed, full total shown, no payment taken on site), totals, Mitti Points earn note, Place order form (name, WhatsApp mobile, referral code, coupon). **No order was submitted during capture.** |
| `09-account-signed-out.png` | Account — signed out | OTP sign-in entry (mobile number). Code sending is env-gated/inert until WhatsApp/email is connected (see overview §3). |
| `10-order-tracking.png` | Order tracking | Guest lookup form (order number + mobile). |
| `11-about.png` | About | Brand story page. |
| `12-help.png` | Help & Policies | Help hub linking policies. |
| `13-shipping-policy.png` | Shipping policy | Delivery charges/timelines as published. |
| `14-returns-policy.png` | Returns policy | Returns/replacement policy as published (broken-in-transit replacement first). |
| `15-terms.png` | Terms & Conditions | Full T&C text. |
| `16-privacy.png` | Privacy | Privacy policy text. |
| `17-page-not-found-404.png` | 404 page | Custom 404 with state-card design (real 404 status). |
| `18-product-not-found.png` | Product not found | Bad product slug → 404 state with recovery path. |
| `19-shop-search-no-result.png` | Shop search — no result | Search "zzzzqqqq" → honest no-result state with "You may like these instead" suggestions. |
| `console-errors.txt` | Capture log | Browser console errors seen during capture (one expected 404 resource). |
