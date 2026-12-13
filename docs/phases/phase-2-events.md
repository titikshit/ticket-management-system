# Phase 2 — Events (CRUD)

Superseded by phase-3-search.

## Goal

Admins can create, update and soft-delete events; any authenticated user can list upcoming events,
paginated. Search and booking stay out of this phase.

## Scope

**In:** `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `GET /api/events`
(upcoming, non-deleted, 50/page), event validation schema, code normalisation (upper-case),
capacity edits that never clobber booked seats.

**Out:** search filters (Phase 3), bookings/add-seats/cancel (Phase 4–5), admin UI (Phase 6).

## Tests

1. `POST /api/events` as admin → **201** with the created event.
2. `POST /api/events` as non-admin → **403**.
3. `POST /api/events` with a duplicate code (and a case variant) → **409** `code_taken`.
4. `POST /api/events` with price ≤ 0 or capacity < 1 or missing fields → **400**.
5. `POST /api/events` stores the code upper-cased.
6. `PUT /api/events/:id` as admin → **200**, fields updated.
7. `PUT /api/events/:id` unknown id → **404**; as non-admin → **403**; duplicate code → **409**.
8. `PUT /api/events/:id` capacity edit keeps bookings intact: sold tickets stay sold
   (`seats_available = capacity − confirmed tickets`), and capacity below the sold count → **400**.
9. `DELETE /api/events/:id` → **204**, event disappears from the list, its bookings survive.
10. `DELETE /api/events/:id` twice → **404** (already soft-deleted).
11. `GET /api/events` returns only upcoming, non-deleted events, ordered by `startsAt`,
    shape `{ data, page, limit, total }`, 50 per page.

## Decisions

- **D22 — Code normalisation:** codes are stored upper-cased and compared upper-cased; duplicates across
  case variants are rejected. Soft-deleted events keep their code forever (no reuse).
- **D23 — Capacity edits:** `PUT` accepts `capacity`, never a raw seat count. Available seats are
  recomputed as `capacity − confirmed tickets`; a capacity below the sold count is rejected with 400.
- **D24 — Soft delete:** `DELETE` sets `deletedAt`; no row is removed, bookings keep their event.
- **D25 — Listing:** only `startsAt > now()` and `deletedAt is null`, ordered by `startsAt` ascending,
  `{ data, page, limit, total }` with `limit` fixed at 50 and `page` defaulting to 1.

## Tasks

1. `events/schema.ts` — zod create/update schemas.
2. `events/service.ts` — create (P2002 → 409), update (capacity rule), soft delete, list.
3. `events/controller.ts` + `routes.ts` — wire with `requireAuth` / `requireAdmin`; replace the 501 stub.
4. Integration tests for items 1–11.
5. `docs/test-reports.md` entry with real counts.

## Exit criteria

- All 11 test groups pass against real Postgres.
- `npm run lint` clean.
- No behaviour outside the scope above; the 501 stub is gone.
- Reviewer sign-off once, at phase end.
