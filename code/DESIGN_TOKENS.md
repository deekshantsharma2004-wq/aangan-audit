# AANGAN — Design Tokens (2026-12-05, founder-approved design image)

Source of truth for the whole site's look. Every page uses these tokens via
`assets/styles.css` — no page invents its own colours, sizes or spacing.
Implementation lives in `:root` at the top of `assets/styles.css` plus the
"REDESIGN LAYER" block at the end of the same file. Changing a token = change
it here first, then in CSS, then re-run the measured visual gate.

## Palette
| Token | Value | Use |
|---|---|---|
| `--bg` | `#FAF1E1` | Page background — warm cream |
| `--ivory` | `#FBF4E6` | Header surface, text on green |
| `--ivory-2` | `#F4E8D2` | Photo placeholder / soft tint surfaces |
| `--paper` | `#FFFDF8` | Card, input, panel surface |
| `--green` | `#16382A` | Deep forest green — headings, primary buttons, footer, strip |
| `--green-2` | `#1E4634` | Raised green (hover, secondary fills) |
| `--green-3` | `#26573F` | Hover green |
| `--terra` | `#B8542F` | Terracotta accent — fills, icons, rules, cart count |
| `--terra-dark` | `#9C4221` | Terracotta TEXT on cream (contrast ≥4.5:1) |
| `--terra-soft` | `#F3DCCB` | Pale terracotta wash |
| `--ink` | `#1E2B23` | Body text on cream/paper |
| `--muted` | `#46564B` | Secondary text on cream (≥4.5:1) |
| `--muted-on-green` | `#C9D4C9` | Secondary text on green (≥4.5:1) |
| `--gold` | `#B08D4C` | Hairlines/edges ONLY — never text, never fills |
| `--gold-dark` | `#7A5F2E` | Text-safe gold shade on cream |
| `--danger` / `--danger-bg` / `--danger-line` | `#7C221B` / `#FBEAE7` / `#D98C7E` | Errors, remove actions |

Rule: terracotta is an accent, never body text on cream except `--terra-dark`.
Gold is never text on cream and never a filled surface.

## Typography
- Headings: **Fraunces** (self-hosted woff2, weights 600–900 + italic 600), colour `--green`.
- Body/UI: **Inter** (400/600/700/800/900), colour `--ink`. Hindi UI: **Mukta** fallback stack.
- Scale: h1 2.4rem (hero 3.4rem desktop / 2rem phone / 1.7rem ≤380px), h2 2rem (1.6rem phone),
  h3 1.14rem, body 1rem/1.6, small .88rem, eyebrow .75rem uppercase letter-spaced (`.18em`).
- Input font-size is 1rem (16px) everywhere — iOS Safari does not auto-zoom on focus.

## Spacing (8pt grid)
`--sp-1..8` = 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 px. Structural spacing uses
these tokens or values on the 4/8 grid. Side margins: 24px desktop, 16px phone.
Max content width 1180px (`.wrap`).

## Radius & shadows
- `--radius: 24px` (cards, tiles, panels), `--radius-lg: 32px` (hero photo, big panels).
- Pills (buttons, chips, header actions): `border-radius: 999px`.
- `--shadow: 0 18px 40px rgba(60,40,20,.14)`, `--shadow-soft: 0 10px 26px rgba(60,40,20,.10)` — warm-tinted, soft.

## Buttons
- Primary: green fill (`--green`), cream text, pill, min-height 48px (52px in hero), padding 12px 24px, weight 700.
- Secondary/ghost: transparent, 1.5px green border, green text.
- Small: min-height 48px (tap target rule — never below 44px anywhere).
- Press feedback: `transform: scale(.97)`, 150ms. Transitions 150–300ms, transform/opacity only.

## Cards & tiles
- Product card: paper surface, 24px radius, soft shadow, photo `aspect-ratio: 4/5` (reserved → no CLS),
  then name → size → pot-only line → price + Add. No text over photos (space tiles use a solid
  cream label pill inside the tile, per founder image).
- Space photo tiles: `aspect-ratio: 16/10` photo, label pill bottom-left.
- Category tiles: photo `16/9` desktop / `4/3` phone.
- Hero pot photo: `4/5` desktop / `16/10` phone, 32px radius frame.

## Icons
Inline SVG only (search, heart, menu) — stroke `--green`, 1.8–2px, round caps.
No emoji as UI icons. Mascot imagery = locked assets in `img/mascot/` only.

## Animation principles
- Hero settle <800ms once (pot scale-settle 650ms, headline word-rise, Saathi wave once then idle).
- Reveals once, transform/opacity only — no layout animation, no blur filters.
- `prefers-reduced-motion` = final state immediately (all loops off, wave replaced by idle).
- Cart/checkout: mascot fully quiet/hidden — never over price or CTA.
- Sticky bars respect `env(safe-area-inset-bottom)`; `viewport-fit=cover` on every page.

## Photography rules (founder guardrails)
- Only the real 88 pot photos (`img/g/`, 511 files) — no AI pots, no stock, no lookalikes.
- Photos used as-is: no background/scene compositing, no stretch (object-fit cover/contain only).
- Below-fold images `loading="lazy"`; every `<img>` carries alt text and width/height where known.
- Wherever a pot is shown, the pot-only line is shown with it.

## Saathi (locked character)
Existing assets only: `idle.webp`, `wave.webm`, `march.webm`, `water.webp`, `sleep.webp`
(+ brand marks in `img/brand/`). No new poses, no redraw, no proportion/face changes.
