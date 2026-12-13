# Test Reports

One entry per run. Newest on top.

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
