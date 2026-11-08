# BlockFit — Create & Challenge (v1.1)

## Flow
Home → **Create Challenge** (`/create`) → place K1/K2/K3 → **Check puzzle** (server exact-cover solver) → Publish (server re-validates) → share URL `/challenge/:shareId` → friend plays as guest → result card → **Share result** / **Remix & challenge back** (`/create?remix=:shareId`) → publish new link. **My Challenges** (`/mine`) lists your published challenges with opens/starts/completions.

## Source map
| Area | File |
|---|---|
| Solver (pure, deterministic, MRV exact cover, time/node limits) | `backend/solver.py` |
| API (check, publish, public fetch, attempts, hint, reveal, complete, consent, mine, rate limits, sanitising) | `backend/challenges.py` (mounted in `backend/server.py`) |
| Solver tests (solvable / unsolvable / timeout / validation / brute-force cross-check) | `backend/tests/test_solver.py` |
| API workflow tests (check → publish → tamper rejection → no-leak → guest attempt → hint → alternate packing win → consent → remix → mine) | `backend/tests/test_challenge_api.py` |
| Black block geometry (client) | `frontend/src/engine/black.ts` |
| Creator UI | `frontend/src/components/create/*` |
| Guest play / result / My Challenges | `frontend/src/components/challenge/*` |
| API client + guest token | `frontend/src/lib/api.ts` |

Run tests: `cd /app/backend && python -m pytest tests -q` (API tests use `BLOCKFIT_API_URL` or `REACT_APP_BACKEND_URL` from `frontend/.env`).

## Geometry
Board 8×8. Black blocks: K1 1×3, K2 1×2 (rotation 0 = horizontal, 90 = vertical), K3 1×1 (no rotation). Rules configurable in `BLACK_PIECES` (server) and `BLACK_DEFS` (client). Coloured pieces A 3×3, B 2×2, C 3×4, D 5×2, E 2×4, F 3×2, G 4×1, H 5×1, 90° rotation allowed (`PIECE_ROTATION_ALLOWED`). 64 − 6 = 58 = total piece area.

## Solver statuses
- `SOLVABLE` — at least one full packing found. Count: `exact` (search finished below cap 200), `lower_bound` (cap/time reached, shown as N+), `unknown`.
- `UNSOLVABLE` — only after the search was exhaustive.
- `UNKNOWN_TIMEOUT` — time (4 s) or node limit hit before an answer; never reported as impossible.
- `INVALID` — layout validation error (missing piece, overlap, out of bounds, bad rotation).
Difficulty = estimate band from solution count (≤2 Hard, ≤12 Medium, else Easy), always labelled "Estimated".

## Database (MongoDB, `DB_NAME` from env)
**challenges** — immutable once published
`share_id` (unique, `secrets.token_urlsafe(12)`, 96-bit), `schema_version` "1.1", `board_rows`, `board_cols`, `black_placements[{pieceId,row,col,rotation}]`, `reference_solution` (server-only), `solution_hash` (sha256), `solution_count{value,kind}`, `difficulty{label,basis,estimated}`, `creator_hash` (sha256 of guest token), `creator_nickname`, `title`, `message`, `remix_of`, `status` "published", `stats{opens,starts,completions}`, `created_at`.
Indexes: `share_id` unique; (`creator_hash`, `created_at` desc).

**attempts**
`attempt_id` (unique token), `share_id`, `player_hash`, `player_nickname`, `status` started|completed, `started_at`, `completed_at`, `elapsed_ms` (client timer, pauses in background), `server_elapsed_ms` (wall clock, audit), `moves`, `hints_used` (server-enforced max 3), `hint_pieces`, `revealed`, `share_consent`, `final_placements`.
Indexes: `attempt_id` unique; (`share_id`, `status`).

**events** — privacy-safe dedupe of opened/started per session
`share_id`, `type`, `session_key` (truncated hash), `created_at`. Index (`share_id`,`type`,`session_key`).

## API (all under `/api`, guest identity via `X-Guest-Token` header — random, stored hashed)
- `POST /challenges/check` {blackPlacements} → status/count/difficulty (no solution). Rate limit 30/min/IP.
- `POST /challenges` {blackPlacements, nickname?, title?, message?, remixOf?} → re-runs solver; 422 unless SOLVABLE. 8/min/IP.
- `GET /challenges/{shareId}` → public-safe fields only (no solution, no creator hash).
- `POST /challenges/{shareId}/attempts` {nickname?} → attemptId (timer starts on Play).
- `POST /attempts/{id}/hint` {placements, locked} → extends the player's own arrangement when possible; max 3.
- `POST /attempts/{id}/reveal` → reference solution (only on explicit reveal; marks attempt revealed).
- `POST /attempts/{id}/complete` {placements, elapsedMs, moves, revealed} → geometric validation of the packing (any valid fill wins).
- `POST /attempts/{id}/consent` {shareConsent, nickname} → creator sees nickname only with consent.
- `GET /challenges/mine` → creator's challenges + aggregate stats.

## Environment variables
Backend: `MONGO_URL`, `DB_NAME`, `CORS_ORIGINS`. Frontend: `REACT_APP_BACKEND_URL` (read by Vite via `envPrefix`).

## Known limitations
- Guest times are friendly/unverified (client timer; server wall-clock stored for auditing).
- Per-challenge Open Graph previews need server rendering; the SPA ships generic BlockFit metadata.
- Rate limiting is in-memory per backend instance.
- Optional sign-in, leaderboards, group challenges are next-phase.
