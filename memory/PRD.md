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

## Backlog
- P1: Phase 2 packs with new obstacle positions (from supplied PDFs)
- P2: Level editor, daily puzzle, haptics, share result
