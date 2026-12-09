# AANGAN — Audit Pack (GitHub)

**Status update 2026-12-10 → [05_STATUS_2026-12-10.md](05_STATUS_2026-12-10.md)** (supersedes older status lines) · **All 88 products → [02_PRODUCTS_88.md](02_PRODUCTS_88.md)** · **Direction/brand/rules → [03_DIRECTION_BRAND_AND_RULES.md](03_DIRECTION_BRAND_AND_RULES.md)**

**Start here → [00_AIM_GOAL_AND_OPERATIONS.md](00_AIM_GOAL_AND_OPERATIONS.md)** — what Aangan is, its aim/goal, what it sells, how it is built and sold, how it will be operated, and what is pending.

Aangan is a premium Indian terracotta-pots e-commerce brand: **88 pot designs, prices from ₹450, Set of 3 at ₹1,199, pots only** (plant/soil/saucer/stand not included). Live site: https://aangan-store-v2.vercel.app

This repository is the complete audit pack (same contents as the Google Drive pack, in browsable GitHub format — no zips). It is **public only for the duration of the external audit** and will be made private afterwards.

## How to audit

1. Read **[00_AIM_GOAL_AND_OPERATIONS.md](00_AIM_GOAL_AND_OPERATIONS.md)** — aim, goal, operations, roadmap.
2. Read **[01_PROJECT_OVERVIEW.md](01_PROJECT_OVERVIEW.md)** — exact live state, architecture, features, rules, known gaps, test status.
3. Use **[04_CHATGPT_AUDIT_PROMPT.md](04_CHATGPT_AUDIT_PROMPT.md)** — ready-to-paste 5-expert audit prompt.
4. Look at the **screenshots** below (or in `screenshots/`) — every page at phone (393px) and laptop (1280px). `screenshots/CAPTIONS.md` explains each screen.
5. Inspect the **code** in `code/` (exact live commit `57adb51` text files, secrets removed — `.env.example` has placeholders only) and the **project documents** in `docs/`. Note: binary assets (511 catalogue product photos under `code/img/…`, fonts, videos) are **not in this repo yet** — see `05_STATUS_2026-12-10.md`.

> Honesty note: screenshots were rendered locally from the exact live commit `57adb51` with a freshly seeded local Postgres (identical code + seed data to production) because the capture browser could not reach the production URL. Code and data are identical to production; only the host differs.

## Repo contents

| Path | What it is |
|---|---|
| `00_AIM_GOAL_AND_OPERATIONS.md` | Aim/goal, what/how/operate, roadmap — **read first** |
| `01_PROJECT_OVERVIEW.md` | Complete project overview: live state, architecture, rules, tests |
| `02_PRODUCTS_88.md` | All 88 products: categories, real prices, sizes, photo file list (from catalogue seed) |
| `03_DIRECTION_BRAND_AND_RULES.md` | Final design direction, brand, Saathi, non-negotiable rules |
| `05_STATUS_2026-12-10.md` | True status 2026-12-10: mega round done not deployed, payment KYC pending, pending decisions |
| `04_CHATGPT_AUDIT_PROMPT.md` | Ready-to-paste audit prompt (5 expert roles) |
| `screenshots/phone/` | 22 phone screenshots (393px) |
| `screenshots/laptop/` | 22 laptop screenshots (1280px) |
| `screenshots/CAPTIONS.md` | What each screenshot shows / what to audit |
| `code/` | Live site source text files (commit `57adb51`), secrets removed; binary photos/fonts not included yet |
| `docs/` | Master Plan, Requirements Master, Rule Book, audit reports, design tokens, team system |

---

## Screenshot gallery

### Phone (393px)

**Homepage (full page)**
![Phone — Homepage](screenshots/phone/01-home.png)

**Homepage hero (first screen)**
![Phone — Hero](screenshots/phone/01b-home-hero-viewport.png)

**Shop — all 88 designs**
![Phone — Shop](screenshots/phone/02-shop-all.png)

**Collection — Black & Gold**
![Phone — Collection](screenshots/phone/03-collection-black-gold.png)

**Product detail (Ember Handi, ₹900)**
![Phone — Product](screenshots/phone/04-product-detail.png)

**Pot Finder — step 1**
![Phone — Finder 1](screenshots/phone/05-pot-finder.png)

**Pot Finder — step 2**
![Phone — Finder 2](screenshots/phone/05b-pot-finder-step2.png)

**Pot Finder — step 3**
![Phone — Finder 3](screenshots/phone/05c-pot-finder-step3.png)

**Shelf Builder**
![Phone — Shelf Builder](screenshots/phone/06-shelf-builder.png)

**Cart — empty state**
![Phone — Cart empty](screenshots/phone/07-cart-empty.png)

**Cart with item + checkout form**
![Phone — Cart + checkout](screenshots/phone/08-cart-with-item-and-checkout-form.png)

**Account — signed out (OTP)**
![Phone — Account](screenshots/phone/09-account-signed-out.png)

**Order tracking (guest lookup)**
![Phone — Tracking](screenshots/phone/10-order-tracking.png)

**About**
![Phone — About](screenshots/phone/11-about.png)

**Help & Policies**
![Phone — Help](screenshots/phone/12-help.png)

**Shipping policy**
![Phone — Shipping](screenshots/phone/13-shipping-policy.png)

**Returns policy**
![Phone — Returns](screenshots/phone/14-returns-policy.png)

**Terms & Conditions**
![Phone — Terms](screenshots/phone/15-terms.png)

**Privacy**
![Phone — Privacy](screenshots/phone/16-privacy.png)

**404 page**
![Phone — 404](screenshots/phone/17-page-not-found-404.png)

**Product not found**
![Phone — Product 404](screenshots/phone/18-product-not-found.png)

**Shop search — no result**
![Phone — No result](screenshots/phone/19-shop-search-no-result.png)

### Laptop (1280px)

**Homepage (full page)**
![Laptop — Homepage](screenshots/laptop/01-home.png)

**Homepage hero (first screen)**
![Laptop — Hero](screenshots/laptop/01b-home-hero-viewport.png)

**Shop — all 88 designs**
![Laptop — Shop](screenshots/laptop/02-shop-all.png)

**Collection — Black & Gold**
![Laptop — Collection](screenshots/laptop/03-collection-black-gold.png)

**Product detail (Ember Handi, ₹900)**
![Laptop — Product](screenshots/laptop/04-product-detail.png)

**Pot Finder — step 1**
![Laptop — Finder 1](screenshots/laptop/05-pot-finder.png)

**Pot Finder — step 2**
![Laptop — Finder 2](screenshots/laptop/05b-pot-finder-step2.png)

**Pot Finder — step 3**
![Laptop — Finder 3](screenshots/laptop/05c-pot-finder-step3.png)

**Shelf Builder**
![Laptop — Shelf Builder](screenshots/laptop/06-shelf-builder.png)

**Cart — empty state**
![Laptop — Cart empty](screenshots/laptop/07-cart-empty.png)

**Cart with item + checkout form**
![Laptop — Cart + checkout](screenshots/laptop/08-cart-with-item-and-checkout-form.png)

**Account — signed out (OTP)**
![Laptop — Account](screenshots/laptop/09-account-signed-out.png)

**Order tracking (guest lookup)**
![Laptop — Tracking](screenshots/laptop/10-order-tracking.png)

**About**
![Laptop — About](screenshots/laptop/11-about.png)

**Help & Policies**
![Laptop — Help](screenshots/laptop/12-help.png)

**Shipping policy**
![Laptop — Shipping](screenshots/laptop/13-shipping-policy.png)

**Returns policy**
![Laptop — Returns](screenshots/laptop/14-returns-policy.png)

**Terms & Conditions**
![Laptop — Terms](screenshots/laptop/15-terms.png)

**Privacy**
![Laptop — Privacy](screenshots/laptop/16-privacy.png)

**404 page**
![Laptop — 404](screenshots/laptop/17-page-not-found-404.png)

**Product not found**
![Laptop — Product 404](screenshots/laptop/18-product-not-found.png)

**Shop search — no result**
![Laptop — No result](screenshots/laptop/19-shop-search-no-result.png)
