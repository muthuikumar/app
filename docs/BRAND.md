# GridDare — Brand implementation

> **v2 — Brand Book (08 Nov 2026, "Blocked Grid")** supersedes the tile-G concept below. Symbol: rounded board outline + three charcoal obstacles + one lime highlight. Generator: `scripts/brand_assets_v2.py`. Primary tagline "Set the Blocks. Solve the Dare." (logo/splash/manifest); campaign line "Create. Challenge. Conquer." (home kicker). Assets in `frontend/public/brand/`: `griddare-horizontal.svg/.png`, `griddare-horizontal-light.svg`, `griddare-symbol.svg`, `griddare-symbol-light.svg`, `griddare-symbol-monochrome.svg`, `griddare-app-icon.svg/-512.png`, `og-card.png`, `brand-tokens.json`; PWA `icons/pwa-192.png`, `icons/pwa-512.png`, `icons/maskable-512.png`, `icons/apple-touch-icon.png`, `favicon-32.png`, `favicon.svg`. Tokens add Charcoal #3A3F46 and Muted Slate #94A3B8 (CSS vars `--gd-*` in index.css). In-game fixed obstacles are grey-shaded (charcoal gradient + light edge + hatch) so they read clearly on navy. Copy: Play · Create Challenge · Check Puzzle · Challenge a Friend · Rematch.

Tagline: **Create. Challenge. Conquer.** Storage keys keep the `blockfit.v1.*` prefix so existing progress, daily streaks, sessions and challenge attempts carry over.

## Tokens (frontend/tailwind.config.js)
| Token | Hex | Use |
|---|---|---|
| `ink` (Midnight Navy) | #0B1220 | App background, text on lime |
| `lime` (Electric Lime) | #C8F542 | Primary CTA, highlights, valid states |
| Cloud White | #F8FAFC | Foreground type, white logo |
| `slate` | #475569 | Inactive icons, outlines |
| `muted` | #CBD5E1 | Secondary text on navy |
| `surface` / `raised` / `line` | #121B2E / #1A2540 / #2C3A55 | Cards, controls, borders (derived from navy) |

Fonts: Montserrat 600–800 (`font-display`, headings & wordmark), Poppins 400–700 (body/UI), loaded from Google Fonts (OFL). Radii: controls 12 px, cards 16–24 px. Valid/invalid states always pair colour with text/icons.

## Logo system
Geometric "G" from a 5×5 tile grid with one lime accent tile (chamfered corner tiles). Source of truth: `scripts/brand_assets.py` (re-run to regenerate) and `frontend/src/components/brand/Logo.tsx` (inline SVG, same geometry).

| File | Purpose |
|---|---|
| `public/brand/griddare-logo-dark.svg` | Horizontal lockup for dark backgrounds (wordmark outlined to paths) |
| `public/brand/griddare-logo-light.svg` | Lockup for light backgrounds |
| `public/brand/griddare-logo-mono.svg` | Single-colour lockup |
| `public/brand/griddare-mark-{dark,light,mono}.svg` | Symbol only (mono uses `currentColor`) |
| `public/brand/griddare-app-icon.svg` / `-512.png` | App icon master (navy G on lime) |
| `public/favicon.svg`, `public/favicon.png` (32) | Favicon |
| `public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png`, `apple-touch-icon.png` (180) | PWA / iOS icons |
| `public/brand/og-card.png` (1200×630) | Social share card (true 8×8 geometry) |

## Applied to
Document title & meta, Open Graph/Twitter card, PWA manifest (name, short name, colours, icons), branded loading splash (`index.html`), home (logo, headline "Think you can solve it?", three actions: Play Puzzles → `/play`, Create a Challenge → `/create`, My Challenges → `/mine` with Created/Received tabs), page headers (logo link home), challenge loading state, result card ("Challenge completed! Dare someone else."), share texts ("I made a GridDare puzzle for you. Can you solve it?").

## Not done / legal
Per the brand brief, GridDare is a working name — trademark and domain clearance are still required before public launch. Per-challenge dynamic OG images need server rendering (currently one generic card).
