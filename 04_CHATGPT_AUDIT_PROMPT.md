# ChatGPT Audit Prompt — AANGAN (paste this with the pack links)

You are auditing AANGAN, a premium Indian terracotta-pots e-commerce website (live: https://aangan-store-v2.vercel.app). I cannot send you photos directly, so this Google Drive pack is your eyes. Audit ONLY from the evidence in the pack + the live site if you can open it. Do not invent facts; mark anything you cannot verify as UNVERIFIED.

**Start here, in this order:**
1. `01_PROJECT_OVERVIEW.md` — what the project is, exact live state, what is NOT live, rules, architecture, features.
2. `02_SCREENSHOTS_ALL.zip` — every page at phone (393px) and laptop (1280px). Read `CAPTIONS.md` inside first; it explains what each screen shows.
3. `03_CODE.zip` — the exact live code (commit 57adb51). No secrets inside (env names only, in `.env.example`).
4. `05_DOCS.zip` — Master Plan, Requirements Master (105 requirements), Rule Book, Design Tokens, Team System, and the 2026-12-06 frontend + backend audit reports.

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
- A separate list: "Already fixed in the running mega round (do not re-report)" — cross-check against the 2026-12-06 audit reports in `05_DOCS.zip` and the overview §3/§7.
- A separate list: "Could not verify from the pack" (e.g., real payment, real WhatsApp sending, real-device Safari behaviour).
- End with: the top 5 changes you would make first, in order, with one-line reasons.

Be brutally honest. If something looks AI-generated, generic, or cheap, say so and point at the exact screenshot. If the pack contradicts itself (docs vs code vs screenshots), call it out.
