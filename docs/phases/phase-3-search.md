# Phase 3 — Event search

Superseded by phase-4-booking.

## Goal

`GET /api/events/search` filters events by name, venue, category, date range and price range, combined
with AND, paginated like the listing. No new tables, no schema change.

## Scope

**In:** `GET /api/events/search` with optional `name`, `venue`, `category`, `from`, `to`, `minPrice`,
`maxPrice`; case-insensitive `contains` for text; inclusive date bounds on `startsAt`; inclusive price
bounds; `{ data, page, limit, total }` with 50 per page; 400 on an inverted range; past and soft-deleted
events excluded.

**Out:** fuzzy matching, sorting parameters, full-text search, any UI.

## Tests

1. No filters → same result as the listing (upcoming, non-deleted, ordered by `startsAt`).
2. `name` matches case-insensitively and on a substring.
3. `venue` matches case-insensitively and on a substring.
4. `category` matches exactly (a different case does not match).
5. `from`/`to` bound `startsAt` inclusively.
6. `minPrice`/`maxPrice` bound `price` inclusively.
7. All filters combined → only the event matching every one.
8. No matches → empty `data` with `total: 0`.
9. Inverted date range (`from` > `to`) → **400**; inverted price range → **400**; non-numeric price → **400**.
10. Unknown query keys are ignored.
11. `page` 2 returns the next 50 rows with the same `total`.
12. Past and soft-deleted events never appear.

## Decisions

- **D26 — Matching:** text filters use case-insensitive `contains`; `category` is an exact match
  (a filter, not a search); date and price bounds are inclusive.
- **D27 — Invalid ranges:** `from > to` or `minPrice > maxPrice` → 400 `invalid_range`; a non-numeric
  price or date → 400 `validation_error`. An inverted range is never answered with an empty list.
- **D28 — Pagination:** identical envelope and page size to the listing (`{ data, page, limit, total }`,
  50 per page), so the SPA can swap endpoints without changing its handling.
- **D29 — Query parsing:** unknown query keys are ignored rather than rejected.

## Tasks

1. `events/search-schema.ts` — zod schema for the query string.
2. `events/service.ts` — `searchEvents(filters, page)` building the Prisma `where`.
3. `events/controller.ts` + `routes.ts` — `GET /search` before `/:id` routes, `requireAuth`.
4. Integration tests for items 1–12.
5. Test-report entry with real counts.

## Exit criteria

- All 12 test groups pass against real Postgres.
- `npm run lint` clean.
- Listing behaviour unchanged.
- One review round at phase end.
