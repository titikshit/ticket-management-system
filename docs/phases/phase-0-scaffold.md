# Phase 0 — Scaffold

Superseded by phase-1-auth.

## Goal

Both packages install, boot, lint and run their test runners, so later phases start from a working harness
instead of fighting tooling. No application behaviour is built here.

## Scope

**In:** Postgres image + compose, `.env.example`, backend skeleton (app/server split, env validation,
Prisma client wiring, error-envelope middleware shell, empty router), frontend skeleton (Vite, React,
Tailwind, Router, Query client, API client stub), ESLint + Prettier + Vitest configuration, one smoke test.

**Out:** auth, events, bookings, seed data, UI screens, styling pass. The first behaviour tests belong to
Phase 1.

## Tests

One smoke test only, to prove the runner and Supertest wiring work end to end:

1. `GET /api/health` → **200** `{ "status": "ok" }`, no auth required.

The API's own behaviour tests start in Phase 1, written failing first.

## Decisions

- **D12 — Version pins:** TypeScript 5.9.3, Prisma CLI and client both 7.10.1, Express 5.3.0, Vitest 5.1.2,
  Vite 8.4.2, React 19.3.1, Tailwind 4.3.5, `@types/node` 22.20.8 to match the Node 22 runtime.
- **D13 — Password hashing:** `bcrypt` 6 with `@types/bcrypt` 6.
- **D14 — Database:** PostgreSQL 17, two databases `tickets_dev` and `tickets_test`, URLs read from
  `DATABASE_URL` and `TEST_DATABASE_URL` and validated with zod at boot.
- **D15 — Error envelope:** every error response is `{ error: { code, message } }`, produced by one
  error-handler middleware; unknown errors become 500 without leaking internals.
- **D16 — App/server split:** `app.ts` returns the Express app without listening (Supertest drives it),
  `server.ts` owns the port and shutdown.
- **D17 — Test isolation (set up now, used from Phase 1):** a `tests/helpers/db.ts` that truncates all
  tables before each test, so integration tests run against committed state.

## Tasks

1. `docker/postgres/Dockerfile` + `init/01-databases.sql` (creates `tickets_test`), root `docker-compose.yml`.
2. Root `.env.example` with both database URLs.
3. `backend/` package.json scripts (`dev`, `test`, `test:watch`, `lint`, `build`, `seed`, `migrate`),
   tsconfig, Vitest config, ESLint + Prettier.
4. `backend/src/`: `config/env.ts`, `lib/prisma.ts`, `lib/http-error.ts`, `middleware/error-handler.ts`,
   empty `app.ts` router, `server.ts`.
5. `backend/tests/health.test.ts` + `tests/helpers/client.ts`.
6. `frontend/` Vite + React + Tailwind v4 + Router + Query client shell, `api/client.ts` stub, Vitest +
   jsdom + MSW setup.
7. Run install, lint, typecheck and tests in both packages; record the run in `docs/test-reports.md`.

## Exit criteria

- `npm install`, `npm run lint` and `npm test` succeed in both packages.
- The health test passes, and `npm test` in the frontend runs the configured runner.
- `npm run dev` boots the API on its port and answers `GET /api/health`.
- `docs/test-reports.md` has a real entry with counts.
- All Phase 0 commits are `chore:` — the first `test:` commit arrives in Phase 1.
