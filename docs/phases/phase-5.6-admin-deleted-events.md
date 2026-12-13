# Phase 5.6 — Admin deleted events

## Goal

Give the admin dashboard a **Deleted** tab backed by real data: an admin-only query parameter that
includes soft-deleted events, and a `deletedAt` field so the UI can tell them apart.

## Scope

**In:** `includeDeleted=true` on `GET /api/events` (admin only), `deletedAt` in the event payload,
tests, contract update. With the flag set the `startsAt > now()` filter is dropped, so soft-deleted events
that have already started remain visible to the admin.

**Out:** restoring a deleted event, permanent deletion, UI work (Phase 6), filtering by deleted state in
`/search`.

## Tests

1. An admin with `includeDeleted=true` receives both active and soft-deleted events; active rows carry
   `deletedAt: null`.
2. Without the parameter, soft-deleted events stay hidden.
3. A non-admin using the parameter gets **403** `forbidden`.
4. Unauthenticated requests are still **401**.

## Decisions

- **D39 — One parameter, not two:** `includeDeleted=true` widens the list instead of a separate
  `deleted=true` endpoint, so the admin table and the public list share one code path.
- **D40 — `deletedAt` in the payload:** every event response now carries `deletedAt` (`null` when active),
  which is what lets the SPA split tabs client-side.
- **D41 — Ordering:** active rows first, then deleted (`deletedAt` ascending with `NULLS FIRST`, then
  `startsAt`). Postgres sorts NULLs last on a plain ascending sort, so the explicit `nulls: "first"` is
  required and is asserted by the test.

## Tasks

1. `listEvents(page, includeDeleted)` widens the `where` clause.
2. Controller parses the flag and enforces `ADMIN`.
3. `serialise` emits `deletedAt`.
4. Tests 1–3 (401 already covered).
5. Contract entry.

## Exit criteria

- 100 backend tests pass, lint clean.
- Default behaviour of `GET /api/events` unchanged.
- Contract documents the parameter and the new field.
