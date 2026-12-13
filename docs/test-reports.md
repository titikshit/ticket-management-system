# Test Reports

One entry per run. Newest on top.

## 2026-12-13 — unit

- **Command:** `npx vitest run` (frontend)
- **Result:** 19 passed, 0 failed (1 file)
- **Notes:** Phase 6 review fixes — boot refresh, 401 retry-once, page-2 load more, admin create/delete/add-seats covered; dialog focus-steal fixed; logout clears the query cache; admin role derived from the token; mutation failures surface a toast.


## 2026-12-13 — unit

- **Command:** `npx vitest run` (frontend)
- **Result:** 13 passed, 0 failed (1 file)
- **Coverage:** — (not measured)
- **Notes:** Phase 6 SPA — feed renders, guest CTA, category reaches the search endpoint, sold-out and started buttons disabled, heart stays local, booking posts `{ tickets }` and closes, 409 shows inline, cancel flips the row, started bookings lose Cancel, member bounced from `/admin/events`, admin allowed, guest redirected to login.


## 2026-12-13 — integration

- **Command:** `npx vitest run` (backend)
- **Result:** 101 passed, 0 failed (12 files)
- **Notes:** Phase 5.6 review fixes — active rows now sort before deleted (`NULLS FIRST`, asserted by order not by lookup), `includeDeleted` no longer hides past events, `deletedAt` is required in the serialiser shape, and `searchEvents` keeps its simple ordering.


## 2026-12-13 — integration

- **Command:** `npx vitest run` (backend)
- **Result:** 100 passed, 0 failed (12 files)
- **Notes:** Phase 5.6 — admin-only `includeDeleted=true` widens the events list, `deletedAt` added to the event payload, non-admin use returns 403. Default listing unchanged.


## 2026-12-13 — integration

- **Command:** `npx vitest run` (backend)
- **Result:** 98 passed, 0 failed (12 files)
- **Notes:** Phase 5.5 review fixes — capacity ceiling exercised end to end (create at 100,000,000, add 1 seat ⇒ 400 `capacity_overflow`), contract documents the refresh-cookie attributes and the limit, `bookings/me` now carries the event `photoUrl`.


## 2026-12-13 — integration

- **Command:** `npx vitest run` (backend)
- **Result:** 97 passed, 0 failed (12 files)
- **Notes:** Phase 5.5 — `events.photo_url` migration, exposed as `photoUrl` in the event payload (null until uploads exist). Dev DB reset to clear a modified-migration checksum; seed re-run.


## 2026-12-13 — integration

- **Command:** `npx vitest run` (backend)
- **Result:** 96 passed, 0 failed (12 files)
- **Notes:** Phase 5 review fixes — add-seats returns the updated row from `UPDATE … RETURNING`, oversized requests are 400, 401 covered on all three new routes, `bookings/me` ties broken by id, phase 1 and 4 marked superseded.


## 2026-12-13 — integration

- **Command:** `npx vitest run --coverage` (backend)
- **Result:** 95 passed, 0 failed (12 files)
- **Coverage:** 94% statements, 95% lines
- **Notes:** Phase 5 — bookings/me scoped to the caller, cancel with owner/confirmed/start guards and seat restore, double-cancel race (one 200, one 409), add-seats raising capacity and availability together. Invariant `capacity = seats_available + sold` asserted after each seat-changing operation.


## 2026-12-13 — integration

- **Command:** `npx vitest run` (backend)
- **Result:** 83 passed, 0 failed (11 files)
- **Notes:** Phase 4 review fixes — partial-capacity race (5 of 10 two-seat requests), booking ownership asserted, one clock shared between the SQL guard and the classification, router mounted at `/api/events`.


## 2026-12-13 — integration

- **Command:** `npx vitest run --coverage` (backend)
- **Result:** 81 passed, 0 failed (11 files)
- **Coverage:** 94% statements, 95% lines
- **Notes:** Phase 4 booking — conditional seat decrement with price snapshot, 400/404/409 classification, and the 10-way last-seat race producing exactly one 201. Ticket counts must be JSON numbers, so `"2"` is a 400.


## 2026-12-13 — integration

- **Command:** `npx vitest run` (backend)
- **Result:** 67 passed, 0 failed (10 files)
- **Coverage:** — (not re-measured)
- **Notes:** Phase 3 review fixes — `Infinity`/`1e400` prices and overflowing page numbers now 400, `createTestUser` uses randomUUID, capacity decision log superseded.


## 2026-12-13 — integration

- **Command:** `npx vitest run --coverage` (backend)
- **Result:** 67 passed, 0 failed (10 files)
- **Coverage:** 93% statements, 95% lines
- **Notes:** Phase 3 search — name/venue substring, exact category, inclusive date and price bounds, AND combination, 400 on inverted ranges, unknown keys ignored, 50-per-page. Vitest switched to a threads pool with isolate off after the container hit its PID ceiling (144 unreapable zombies from earlier runs).


## 2026-12-13 — integration

- **Command:** `npx vitest run --coverage` (backend)
- **Result:** 54 passed, 0 failed (9 files)
- **Coverage:** 91% statements, 93% lines
- **Notes:** Phase 2 review fixes — capacity edit now runs under SELECT … FOR UPDATE inside one transaction, malformed ids return 404, seed reads SEED_ADMIN_* from env and refuses production, admin helper uses randomUUID.

## 2026-12-13 — integration

- **Command:** `npx vitest run --coverage` (backend)
- **Result:** 53 passed, 0 failed (9 files)
- **Coverage:** 91% statements, 93% lines
- **Notes:** Phase 2 events CRUD — create/update/delete/list, upper-cased codes, capacity edits that keep sold tickets, soft delete with bookings intact. Middleware test updated to expect 200.

## 2026-12-13 — integration

- **Command:** `npx vitest run` (backend)
- **Result:** 42 passed, 0 failed (8 files)
- **Coverage:** —
- **Notes:** Seed script added (admin + 6 events, idempotent). JWT verify pins HS256 and validates payload shape. Vitest capped at one worker after hitting the container PID limit.

## 2026-12-13 — integration

- **Command:** `npm test` (backend, TOCTOU fix + review items)
- **Result:** 42 passed, 0 failed (8 files)
- **Notes:** Tests 21–26 — all unit tests pass (password hash/verify, JWT sign/verify/expired/tampered). 42/42 green. Phase 1 auth complete.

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
