# Implementation Plan — Event Ticket Booking System

Scope: the Incubyte TDD kata. PERN stack, test-first, commit history must show red‑green‑refactor.
Every decision below was made in the planning interview (D1–D11, `docs/decision.md`).

## Non-goals

- Live deployment (deferred), email verification, password reset, real payments, refresh-token reuse UI, event detail page (not required by the PDF).

## Decisions baked in

| # | Decision |
|---|---|
| D1 | Express + Prisma, TypeScript; Prisma interactive transactions |
| D2 | 15m access JWT with `role` claim; refresh token; no DB user lookup per request |
| D3 | Refresh = opaque random token, hash stored, `httpOnly` `SameSite=Strict` cookie, rotated on use, family revoked on reuse |
| D4 | Booking = one transaction with atomic conditional `UPDATE ... WHERE seats_available >= n` |
| D5 | Soft delete events (`deleted_at`) |
| D6 | Search filters ANDed, case-insensitive `contains`, 50/page, `{ data, page, limit, total }` |
| D7 | Cancel: 403 not owner, 409 already cancelled, 400 already started; atomic seat restore |
| D8 | Vite + React Router + TanStack Query; access token in memory; 401→refresh→retry; server-side admin |
| D9 | Vitest + Supertest on real Postgres; RTL + MSW for the SPA |
| D10 | `backend/` + `frontend/`, docker-compose Postgres, Prisma migrations, ESLint + Prettier, no workspaces |
| D11 | Deliverables: README, screenshots, test report, raw `prompts/`; no deploy |

## Data model

```prisma
model User {
  id           String        @id @default(uuid())
  email        String        @unique
  passwordHash String
  name         String
  role         Role          @default(USER)
  createdAt    DateTime      @default(now())
  bookings     Booking[]
  refreshTokens RefreshToken[]
}

model RefreshToken {
  id        String    @id @default(uuid())
  userId    String
  tokenHash String    @unique
  familyId  String
  usedAt    DateTime?
  expiresAt DateTime
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([familyId])
}

model Event {
  id             String    @id @default(uuid())
  code           String    @unique
  name           String
  venue          String
  category       String
  startsAt       DateTime
  price          Decimal   @db.Decimal(10, 2)
  seatsAvailable Int
  deletedAt      DateTime?
  bookings       Booking[]
  @@index([startsAt])
  @@index([deletedAt])
}

model Booking {
  id         String        @id @default(uuid())
  userId     String
  eventId    String
  tickets    Int
  totalPrice Decimal       @db.Decimal(10, 2)  // price at booking time × tickets
  bookedAt   DateTime      @default(now())
  status     BookingStatus @default(CONFIRMED)
  user       User          @relation(fields: [userId], references: [id])
  event      Event         @relation(fields: [eventId], references: [id])
  @@index([userId])
  @@index([eventId])
}

enum Role { USER ADMIN }
enum BookingStatus { CONFIRMED CANCELLED }
```

DB constraints beyond Prisma: `seats_available >= 0`, `tickets >= 1`, `price > 0` (raw SQL in the migration).

## API contract

All responses JSON. Errors: `{ "error": { "code": "<stable_code>", "message": "<human readable>" } }`.
Validation via zod; unknown fields stripped (not rejected).

| Method | Path | Auth | Success | Errors |
|---|---|---|---|---|
| POST | `/api/auth/register` | – | 201 `{ user, accessToken }` | 400 invalid, 409 email taken |
| POST | `/api/auth/login` | – | 200 `{ user, accessToken }` + refresh cookie | 400 invalid, 401 bad credentials |
| POST | `/api/auth/refresh` | cookie | 200 `{ accessToken }`, rotated cookie | 401 invalid/reused/expired |
| POST | `/api/auth/logout` | cookie | 204, cookie cleared | – |
| GET | `/api/events` | user | 200 `{ data, page, limit, total }` upcoming, non-deleted | 401 |
| GET | `/api/events/search` | user | 200 paged result | 400 inverted range / bad price, 401 |
| POST | `/api/events` | admin | 201 event | 400 invalid, 401, 403, 409 duplicate code |
| PUT | `/api/events/:id` | admin | 200 event | 400 invalid / capacity below sold, 403, 404, 409 duplicate code |
| DELETE | `/api/events/:id` | admin | 204 (soft delete) | 403, 404 |
| POST | `/api/events/:id/book` | user | 201 booking | 400 bad ticket count / event started, 403 not admin-irrelevant, 404 event, 409 not enough seats |
| POST | `/api/events/:id/add-seats` | admin | 200 event | 400 `seats` not ≥ 1, 403, 404 |
| GET | `/api/bookings/me` | user | 200 list (newest first) | 401 |
| POST | `/api/bookings/:id/cancel` | user | 200 booking | 400 started, 403 not owner, 404, 409 already cancelled |

Notes: `PUT` sets **capacity**, never raw `seatsAvailable` — the API recomputes available seats in one statement (see below). Seats unchanged on every 4xx booking path; duplicate-code check is case-insensitive (`mode: 'insensitive'`) unless we normalise codes to upper-case on write (do that: store `code` upper-case, compare upper-case).

## Core transactions

**Book** (`D4`):

```sql
BEGIN;
UPDATE events
   SET seats_available = seats_available - $n
 WHERE id = $id
   AND deleted_at IS NULL
   AND starts_at > now()
   AND seats_available >= $n
RETURNING price, seats_available;
-- 0 rows => classify: event missing/deleted => 404, started => 400, seats < n => 409; ROLLBACK
INSERT INTO bookings (user_id, event_id, tickets, total_price, status)
VALUES ($uid, $id, $n, $price * $n, 'CONFIRMED');
COMMIT;
```

**Cancel** (`D7`):

```sql
BEGIN;
SELECT b.*, e.starts_at FROM bookings b JOIN events e ON e.id = b.event_id
 WHERE b.id = $bid FOR UPDATE OF b;
-- missing => 404; b.user_id <> $uid => 403; b.status = CANCELLED => 409; e.starts_at <= now() => 400
UPDATE bookings SET status = 'CANCELLED' WHERE id = $bid;
UPDATE events SET seats_available = seats_available + $tickets WHERE id = $eventId;
COMMIT;
```

**Event update** (capacity edit):

```sql
-- guard first: $capacity >= SUM(confirmed tickets) else 400
UPDATE events e
   SET seats_available = $capacity - COALESCE(
         (SELECT SUM(b.tickets) FROM bookings b
           WHERE b.event_id = e.id AND b.status = 'CONFIRMED'), 0)
 WHERE e.id = $id AND e.deleted_at IS NULL
RETURNING seats_available;
```

**Refresh** (`D3`): single transaction — look up hash, reject if `usedAt` set (and revoke the whole `familyId`), reject if expired, mark used, insert new row with same `familyId`, return new token.

## Phases (each ends with a commit or a small commit series)

Commit convention: `test:` commit adds failing tests (red), `feat:`/`fix:` commit makes them pass, `refactor:` cleans up. AI co-author trailer on AI-assisted commits.

### Phase 0 — Scaffold (`chore:`)
1. `docker-compose.yml` with Postgres dev + test databases.
2. Root `.env.example`, `README.md` skeleton.
3. `backend/` package: TypeScript, tsconfig, ESLint/Prettier, Vitest, Prisma init.
4. Test helper: `tests/helpers/db.ts` truncating tables between tests.
5. First test: `GET /api/events` returns 401 without a token (red), then app + error middleware (green).

### Phase 1 — Auth (`test:` → `feat:`)
- Unit: password hashing, token sign/verify, refresh hash.
- Integration: register (201, 409 duplicate email, 400 weak payload), login (200/401), protected route without/with stale token.
- Refresh rotation: success issues new cookie, reuse marks family revoked, expired token 401.
- Middleware `requireAuth`, `requireAdmin` (403 for non-admin).
- Seed script: admin user + 6 demo events (one past, one sold out, mixed categories).

### Phase 2 — Events CRUD (`test:` → `feat:`)
- Create: 201/403 non-admin/409 duplicate code (including case variant)/400 invalid.
- Update: same matrix, 404 unknown id, soft-deleted id, 400 when capacity < confirmed tickets.
- Capacity edit: available = capacity − sold, recomputed in one statement; a concurrent booking is never clobbered (the booking keeps its seats).
- Delete: 204 sets `deleted_at`; event disappears from list and search; bookings survive.
- `GET /api/events`: only upcoming, non-deleted, ordered by `starts_at`, paginated 50.

### Phase 3 — Search (`test:` → `feat:`)
- Each filter alone, all combined, no matches, case-insensitive contains in name/venue, category exact, date range inclusive on `starts_at`, price range on `price`.
- Inverted range → 400; unknown query keys ignored; page 2 works; `total` correct.
- Excludes past and soft-deleted.

### Phase 4 — Booking (`test:` → `feat:`)
- Unit: ticket-count validation, total-price snapshot math.
- Integration: happy path decrements seats and stores snapshot price; 1 ticket; exact remaining seats; too many → 409 and seats unchanged; 0/1.5/-1/"2" → 400; past event → 400; deleted event → 404.
- Concurrency: 10 parallel requests for 1 remaining seat ⇒ exactly 1 × 201, rest 409, seats 0. Also 10 parallel for 5 seats ⇒ 5 success, seats 0.
- `GET /api/bookings/me` scoping (other users' bookings not returned).
- `add-seats`: admin only, `seats ≥ 1`, 200 with new count.

### Phase 5 — Cancel (`test:` → `feat:`)
- Happy path: status CANCELLED, seats restored, `total_price` unchanged.
- 403 non-owner, 409 second cancel, 400 after `starts_at`.
- Seats restored after admin added seats (no cap violation).
- Two simultaneous cancels ⇒ exactly one 200, seats restored once.

### Phase 6 — Frontend (`test:` → `feat:`)
- Vite + TS + Tailwind + Router + Query client; `api/client.ts` with 401→refresh→retry and `credentials: 'include'`.
- Auth: `AuthProvider` (token in memory, boot-time refresh), `RequireAuth`, `RequireAdmin`.
- Pages: Login, Register, Events (search + filters + pagination), My Bookings, Admin Events (create/update/delete/add seats).
- EventCard rules: Book disabled when `seatsAvailable === 0` or `startsAt <= now`.
- MSW handlers mirror the API contract; RTL tests: boot refresh, 401 retry once, search+paging, book flow, cancel visibility, admin route guard, error banner on 409.
- Styling pass: responsive grid, empty states, loading skeletons, toast for errors.

### Phase 7 — Delivery (`docs:`)
- README: overview, architecture, setup (docker, migrations, seed, run both), API table, env vars, test commands, screenshots, "My AI Usage".
- `docs/test-reports.md` entries with real counts + coverage.
- `prompts/` raw session export; redact only credentials/paths.
- Final check: clean clone → `docker compose up` → migrate → seed → both servers → login → book → cancel.

## Test matrix (PDF rule → test)

| Rule | Test level |
|---|---|
| Unique event code (create + update) | integration |
| Tickets integer ≥ 1 (0, -1, 1.5, "2", missing) | unit + integration |
| Tickets ≤ seats available, seats unchanged on failure | integration |
| No booking of past events | integration |
| Booking stores user, event, tickets, total price snapshot, booked-at, status | integration |
| Price snapshot survives later event price change | integration |
| Cancel only by owner | integration |
| Cancel only before start | integration |
| Cancel returns seats, once only | integration |
| Search by each field + combined | integration |
| Auth: register/login/protected/admin | integration |
| Refresh rotation + reuse revocation | integration |
| UI disable rules, admin gating | RTL |

Definition of done: all Phase 0–7 tests green, ≥85% backend coverage, ≥70% SPA coverage, README setup verified from a clean clone, `docs/test-reports.md` current.
