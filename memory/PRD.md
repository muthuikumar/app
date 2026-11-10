# BlockFit — PRD

## Original problem statement
Build BlockFit as a mobile-first responsive web app (not native). Use Phase 1 prototype + puzzle data. 10 playable levels with drag-and-drop coloured blocks, fixed black obstacles, rotation, collision detection, hints, undo, reset, solution validation, level unlocking, local progress saving. React + TypeScript + Vite + Tailwind, installable PWA. Preserve puzzle geometry/solutions; engine must support future levels with moving black obstacles. Deliver Levels 1–10, test mobile + desktop, live URL. No Android/iOS packages.
Reference PDFs supplied (Sliding_Block_Puzzle_12_Challenges, Black_Block_Expert_24_Unique_Puzzles) for future phases.

## User choices
Fresh modern redesign · Hint places & locks one correct piece · 3 hints/level · Move counter + timer · Stars (0 hints=3, 1=2, 2–3=1, solution reveal caps at 1) · Sound FX + mute.

## Architecture
- /app/frontend: Vite 6 + React 18 + TS + Tailwind 3 + vite-plugin-pwa (build → /app/frontend/build). No backend use.
- engine/: types, pieces, levels (per-level `obstacles`, `rows`, `cols`, `solution`, `clues`), engine (collision, isSolved any complete fit, findHint, validateLevel, stars).
- game/state.ts reducer; game/useDrag.ts pointer drag (mouse+touch) + tap-to-place.
- lib/storage.ts localStorage (progress, per-level sessions, mute); lib/sound.ts WebAudio synth.

## Implemented (2026-06)
- Home with 10 level cards, unlock chain, stars, best time; Continue; install button (beforeinstallprompt) + iOS tip
- Game screen: board, drag/tap, rotate (R), undo, reset (keeps hints spent), hint (3), solution preview with confirm, timer, moves, win modal, next level, resume in-progress boards
- Tested by testing agent: 95% pass; Reset star-exploit fixed

- 2026-06: Added 24 "Black Block Expert" levels (11–34, ids bb-01..bb-24) extracted from the PDF vector data (exact obstacles + solutions, all validated); no clues; unlock chain continues after level 10; Home grouped into two packs with obstacle mini-maps. Tested (iteration_2, 100%).
- 2026-06: Daily Puzzle — date-seeded expert layout (24 layouts × 8 board symmetries, lib/daily.ts), streak/best streak, 7-day tracker, countdown; separate from level progress. Tested (iteration_3, 100%).
- 2026-06: Create & Challenge (v1.1) — creator places K1/K2/K3, server exact-cover solver check (SOLVABLE/UNSOLVABLE/UNKNOWN_TIMEOUT/INVALID), server-revalidated immutable publish (MongoDB, 96-bit share IDs), guest play /challenge/:id with server hints, geometric win, result card, share result, remix, My Challenges. Docs: /app/docs/CREATE_CHALLENGE.md. Backend tests 26 pass; E2E iteration_4 pass; minor fixes applied (idempotent complete, XFF, remix race, clock format).
- 2026-06: Test My Puzzle — optional creator test-play of a solver-verified layout (no hints/solution, so no answer leak), test time can be published as "Creator solved it in mm:ss"; difficulty meter (Easy/Medium/Hard, estimated, with basis) on check, share panel and friend landing.
- 2026-06: GridDare rebrand — navy/lime tokens, Montserrat/Poppins, tile-G SVG logo system + icons + OG card (scripts/brand_assets.py), splash screen, new home (Play Puzzles → /play, Create a Challenge, My Challenges with Created/Received tabs), branded share texts & result card. Storage keys unchanged (progress retained). iteration_5 all flows pass. Docs: /app/docs/BRAND.md.
- 2026-06: Logo update to Brand Book "Blocked Grid" symbol (scripts/brand_assets_v2.py, brand-tokens.json, pwa-192/512, favicon-32), tagline "Set the Blocks. Solve the Dare.", brand copy (Play/Create Challenge/Check Puzzle/Challenge a Friend/Rematch); fixed obstacles now grey-shaded for visibility.
- Raw extraction kept at /app/memory/bb_raw.json
- 2026-06: Accounts — optional email sign-in (Emergent-managed Clerk), syncs progress/stars/streak and My Challenges; unique username (3–16 [A-Za-z0-9_], case-insensitive) required before publishing AND before playing a challenge link (guests can claim without email). Backend: accounts.py, clerk_auth.py; iteration_6 53/53 backend + frontend flows pass.
- 2026-06: Play-screen layout — Undo/Hint(badge)/Reset/Solution as a top icon row under the HUD; below the board a single card with a 5x5 selected-block preview (drag from it) and Rotate 90° strip at its bottom (disabled for square pieces), 4 blocks in a 2x2 on the right and 4 in a row below; first free block auto-selected; piece area width matches the board on mobile. iteration_8–12 pass.
- 2026-06: Security audit #2 — reject Clerk tokens whose azp ≠ request origin, Clerk proxy uses the last X-Forwarded-For hop, removed demo /api/status endpoints. iteration_13 100%. Still open: rotate Clerk secret at go-live (managed), set explicit CORS_ORIGINS in prod, username lookup is public by design.
- 2026-06: Code-review fixes (solver label/nesting, run_analysis blocked init), username check trims whitespace, mobile header shows @username.
- 2026-06: Security audit fixes — account APIs accept Bearer only (no cookie, so no CSRF), CORS credentials off and no '*' default, solver calls capped at 4 concurrent (503 "busy" after 5s). iteration_7: 63/63 backend + frontend pass. Open notes: rotate the Clerk test secret before going live; rate limits rely on the platform ingress X-Forwarded-For.

## Backlog
- P0: Landing page (overview, Play in browser, Google Play/App Store buttons) — questions sent, awaiting user answers
- P1: Optional Google sign-in (web). Google Play Games sign-in only possible after a native Android/TWA release
- P1: Sliding Block Puzzle 12 Challenges pack (PDF 1)
- P2: Level editor, daily puzzle, haptics, share result
