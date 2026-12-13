# Test Reports

One entry per run. Newest on top.

## 2026-12-13 — integration

- **Command:** `npm test` (backend, TOCTOU fix + review items)
- **Result:** 21 passed, 0 failed
- **Coverage:** 88% statements, 90% lines
- **Notes:** TOCTOU race fixed (conditional usedAt update). issueRefreshToken extended with familyId param. User fetched via include. ESLint coverage/ ignored. Login test cookie comparison fixed.

## 2026-12-13 — integration

- **Command:** `npm test` (backend, reviewer round-3 review)
- **Result:** 3 passed, 0 failed
- **Coverage:** —
- **Notes:** Test 2 added and passing on `801f960`; `npm run lint` clean. Expected 409 prints a `prisma:error` block for `users_email_key`.

## 2026-12-13 — integration

- **Command:** `npm test` (backend, coder round-3 fixes)
- **Result:** 4 passed, 0 failed
- **Coverage:** 89% statements, 91% lines
- **Notes:** 21/21 green. Register (6 tests), login (4), refresh (4), health (1). Logout and middleware/unit tests still to come.

## 2026-12-13 — integration

- **Command:** `npm test` (backend, reviewer round-2 review)
- **Result:** 2 passed, 0 failed
- **Coverage:** —
- **Notes:** Same 2/2 as the coder run, re-verified on `338a0c3`; register test still hits real Postgres. `npm run lint` clean.

## 2026-12-13 — unit

- **Command:** `npm test` (frontend, reviewer round-2 review)
- **Result:** 1 passed, 0 failed
- **Coverage:** —
- **Notes:** App-shell smoke test unchanged by the fixes; `npm run lint` clean.

## 2026-12-13 — integration

- **Command:** `npm test` (backend)
- **Result:** 2 passed, 0 failed
- **Coverage:** — (not measured yet)
- **Notes:** Register endpoint passes against real Postgres (`tickets_test`). Health smoke test passes. Schema migrated with snake_case mapping and uuid/timestamptz types.

## 2026-12-12 — unit

- **Command:** `npm test` (frontend)
- **Result:** 1 passed, 0 failed
- **Coverage:** — (not measured yet)
- **Notes:** App shell smoke test: `/login` renders through the router; `npm run lint` and `npm run build` clean.

## 2026-12-12 — integration

- **Command:** `npm test` (backend)
- **Result:** 1 passed, 0 failed
- **Coverage:** — (not measured yet)
- **Notes:** Health smoke test only; Prisma adapter verified against Postgres 17.12 (`tickets_dev`).
