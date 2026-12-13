# Phase 5.5 — Event photo URL

## Goal

Events carry a nullable photo reference, so the SPA can render a photo when one exists and fall back to a
gradient when it does not. Uploads to Cloudflare R2 come later; this phase only prepares the contract.

## Scope

**In:** `events.photo_url` column (ERD + Prisma + migration), `photoUrl` in every event response,
contract documentation, tests for null and populated values.

**Out:** upload endpoint, storage client, admin photo field, image validation, serving files.

## Tests

1. A created event returns `photoUrl: null`.
2. After the column is populated, the event payload carries the stored URL.

## Decisions

- **D37 — Nullable column, server-managed:** `photo_url TEXT NULL`; the create/update payloads do not
  accept it, so only the future upload phase writes it.
- **D38 — Rendering contract:** the SPA treats `photoUrl === null` as "no photo" and draws the
  per-category gradient; no client-side placeholder URL is invented.

## Tasks

1. ERD entity updated.
2. Prisma schema field + `add_event_photo_url` migration, applied to dev and test databases.
3. `serialise` in the events service returns `photoUrl`.
4. `docs/api-contract.md` documents the field.
5. Tests 1–2.

## Exit criteria

- 97 backend tests pass, lint clean.
- Both databases migrated.
- Seed unchanged and re-runnable (events carry no photos yet).
