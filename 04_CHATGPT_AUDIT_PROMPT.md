# ChatGPT Audit Prompt — AANGAN (paste this with the pack links)

You are auditing AANGAN, a premium Indian terracotta-pots e-commerce website (live: https://aangan-store-v2.vercel.app). This GitHub repo is your evidence pack. Audit ONLY from the evidence in the repo + the live site if you can open it. Do not invent facts; mark anything you cannot verify as UNVERIFIED.

**Start here, in this order:**
1. `05_STATUS_2026-12-10.md` — true current status (supersedes older status lines): mega round complete but NOT deployed, payment KYC pending, pending founder decisions, known gaps.
2. `00_AIM_GOAL_AND_OPERATIONS.md` — aim/goal, operations, roadmap.
3. `01_PROJECT_OVERVIEW.md` — architecture, features, rules, tests (status lines superseded by file 05).
4. `02_PRODUCTS_88.md` — all 88 products, 8 categories, real prices, photo file list. Seed source: `code/db/seed/catalogue.json` + `price_config.json`.
5. `03_DIRECTION_BRAND_AND_RULES.md` — final design direction (built design is final), brand, Saathi, non-negotiable rules.
6. `screenshots/` — 44 screenshots, phone (393px) + laptop (1280px); read `screenshots/CAPTIONS.md` first. README has the captioned gallery.
7. `code/` — live site source text files (commit 57adb51), no secrets (env names only in `.env.example`). Binary product photos (511) are NOT in the repo yet — mark photo-level findings you cannot evidence as UNVERIFIED.
8. `docs/` — Master Plan, Requirements Master, Rule Book, Design Tokens, Team System, 2026-12-06 frontend + backend audit reports.

**Audit as a team of 5 experts and give findings per expert, each with severity (P0/P1/P2) and evidence (screenshot filename or code file:line):**

1. **UI/UX Designer** — visual hierarchy, spacing system, typography, colour consistency, alignment, mobile vs desktop composition, empty/error/loading states, anything that looks unfinished or template/AI-generated.
2. **Frontend Engineer** — code quality, component reuse, responsive behaviour, performance risks (image weight, CLS sources, JS size), accessibility (contrast, tap targets, focus, labels), SEO basics (titles, meta, OG, sitemap).
3. **First-time Viewer** — within 5 seconds: what does Aangan sell, why is it special, where do I click next? Is the hero doing its job on phone AND laptop?
4. **E-commerce Buyer** — can I find a pot for my space, understand its size, know exactly what is included (pot only), see the real price, add to cart, and check out without confusion? Are shipping/returns clear before payment?
5. **Store Admin / Backend** — pricing integrity (server-side only), order flow, points logic, admin safety, security surface (auth, rate limits, data exposure), what breaks first under load or attack.

**Non-negotiable business rules you must check compliance against (from the overview §6):**
- Only the real 88 pots in real photos; no AI/stock/lookalike pots.
- Pot-only (no plant/soil/saucer/stand) disclosed wherever a pot is shown.
- No fake discounts/reviews/ratings/stock/urgency; MRP = selling price.
- Sizes only "as printed" from the master catalogue; no assumed dimensions.
- Saathi mascot identity locked; purposeful placement only.
- COD disabled; payment gateway NOT live yet — the site must not claim otherwise.
- No founder personal name/address, no invented legal details, no invented phone number.

**Output format:**
- A short verdict per expert (2–3 lines).
- Findings table: severity | page/file | problem | evidence | suggested fix.
- A separate list: "Already fixed in the completed-but-not-deployed mega round (do not re-report as live bugs; flag deploy risk instead)" — cross-check against `05_STATUS_2026-12-10.md`, the 2026-12-06 audit reports in `docs/`, and the overview §3/§7.
- A separate list: "Could not verify from the pack" (e.g., real payment, real WhatsApp sending, real-device Safari behaviour).
- End with: the top 5 changes you would make first, in order, with one-line reasons.

Be brutally honest. If something looks AI-generated, generic, or cheap, say so and point at the exact screenshot. If the pack contradicts itself (docs vs code vs screenshots), call it out.
