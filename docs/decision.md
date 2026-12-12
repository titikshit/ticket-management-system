# Decision Log

One short entry per real decision. Newest on top.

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
