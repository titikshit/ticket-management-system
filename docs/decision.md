# Decision Log

One short entry per real decision. Newest on top.

## 2026-12-13 — Plus Jakarta Sans from @fontsource

- **Status:** accepted
- **Context:** The design tokens require Plus Jakarta Sans; a CDN adds a runtime network dependency and binary files in the repo bloat history.
- **Decision:** Add `@fontsource/plus-jakarta-sans` (weights 400/500/600/700), imported once in `main.tsx`; approved by the user before install.
- **Consequences:** Fonts are bundled and offline-safe; the frontend gains one runtime dependency and the build emits four woff files.

## 2026-12-13 — Capacity edits take a row lock

- **Status:** accepted
- **Context:** The earlier "one statement, no lock" choice left a read-then-write window between the sold-ticket sum and the update.
- **Decision:** The capacity edit runs in one transaction holding `SELECT … FOR UPDATE` on the event row, recomputes available seats under that lock, and writes with `updateMany({ id, deletedAt: null })`.
- **Consequences:** Supersedes the "no version column or lock needed" note of 2026-12-12; correctness relies on bookings updating the event row so they contend for the same lock.

## 2026-12-12 — Event capacity edits derive available seats

- **Status:** superseded by 2026-12-13
- **Context:** An admin edit could overwrite a concurrent booking's seat decrement with a stale absolute seat value.
- **Decision:** `PUT /api/events/:id` sets total capacity; one statement recomputes `seats_available = capacity − SUM(confirmed tickets)`.
- **Consequences:** No version column or lock needed; capacity below the sold count is rejected with 400; seats otherwise change only via book, cancel and add-seats.

## 2026-12-12 — Node.js/TypeScript over Python

- **Status:** accepted
- **Context:** Assessment allows Node.js, Python, or Ruby; a ticketing system sees simultaneous booking demand.
- **Decision:** Node.js with TypeScript for the API, React for the frontend — a PERN stack.
- **Consequences:** One language across frontend and backend means less maintenance and fewer mismatches; Python could also handle the load, Ruby was ruled out for lack of prior experience.

## 2026-12-12 — PostgreSQL over other databases

- **Status:** accepted
- **Context:** Ticket booking data is highly relational and needs high concurrent/simultaneous writes.
- **Decision:** PostgreSQL, chosen over SQLite and MongoDB.
- **Consequences:** SQLite is weak at concurrent writes and MongoDB is non-relational; Redis (hot event caching) and DuckDB (analytics) remain optional add-ons later.
