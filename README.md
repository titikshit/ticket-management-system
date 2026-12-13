# Stagedoor — Event Ticket Booking System

A full-stack event ticket booking application: browse upcoming events, search and filter them,
book tickets, cancel bookings, and — as an admin — manage events and seat inventory.

Built as the Incubyte TDD kata submission on the **PERN stack**: PostgreSQL, Express + Prisma
(TypeScript) for the API, React + Vite + Tailwind CSS for the single-page app.

| | |
|---|---|
| Backend | Node 22, TypeScript, Express 5, Prisma 7, PostgreSQL 17 |
| Frontend | React 19, Vite, Tailwind CSS 4, React Router 7, TanStack Query |
| Tests | Vitest + Supertest (real Postgres), Vitest + Testing Library + MSW |
| Docs | [`docs/api-contract.md`](docs/api-contract.md) · [`docs/implementation-plan.md`](docs/implementation-plan.md) · [`docs/diagrams/erd.puml`](docs/diagrams/erd.puml) · [`docs/test-reports.md`](docs/test-reports.md) |

---

## What it does

**Everyone (signed in)**

- Home feed of upcoming events with search by name/venue, date presets, and category chips.
- Book tickets from an event card — a stepper picks the quantity and shows the live total. The Book
  button is disabled when an event is sold out or has already started.
- "My bookings" page listing the caller's bookings newest first, with Cancel available only while a
  booking is confirmed and its event hasn't started.

**Admins (in addition)**

- Create, update and delete (soft delete) events from a dashboard, including past deleted events.
- Add seats to an event.
- `includeDeleted=true` on the events list to inspect soft-deleted rows.

**Guarantees the API upholds**

- `capacity = seats_available + SUM(tickets of CONFIRMED bookings)` after every operation.
- Seats are decremented inside a transaction with a conditional update, so simultaneous bookings can
  never oversell and a failed request never moves seats.
- `bookings.total_price` is a snapshot of the price at booking time; later price edits don't rewrite it.
- Event codes are unique case-insensitively and are kept by soft-deleted events.
- Refresh tokens rotate on every use; replaying one revokes the whole token family.

---

## Architecture

```
backend/
  src/
    app.ts                 Express app: routers, 404, error handler
    server.ts              HTTP server bootstrap
    config/env.ts          zod-validated environment
    lib/                   prisma, jwt, password hashing, http errors, uuid
    middleware/            requireAuth, requireAdmin, errorHandler
    modules/
      auth/                routes, controller, service, schema
      events/              routes, controller, service, schema, search-schema
      bookings/            routes, controller, service, schema
  prisma/
    schema.prisma          generated from docs/diagrams/erd.puml
    migrations/            SQL migrations (checked in, never rewritten)
    seed.ts                admin user + 6 demo events
  tests/
    unit/                  pure rules (password hashing, JWT)
    integration/           HTTP against a real PostgreSQL test database

frontend/
  src/
    api/                   fetch client (401 → refresh → retry once), query hooks, types
    auth/                  AuthProvider (token in memory), route guards
    components/            Button, Dialog, EventCard, Carousel, Toast, …
    pages/                 Home, Login, Register, MyBookings, AdminEvents
    lib/                   formatting, query client, jwt decoding
  tests/                   Vitest + Testing Library + MSW
```

The access token lives in memory only; the refresh token is an `HttpOnly`, `SameSite=Strict` cookie
scoped to `/api/auth`. On boot the SPA calls `/api/auth/refresh` once, and any `401` triggers a single
refresh-then-retry.

Data model, constraints and invariants live in [`docs/diagrams/erd.puml`](docs/diagrams/erd.puml) —
it is the source of truth for the schema. Endpoint-by-endpoint behaviour, error codes and payload
shapes live in [`docs/api-contract.md`](docs/api-contract.md).

---

## Running it locally

### Prerequisites

- Node.js 22+
- Docker (for PostgreSQL) — or any PostgreSQL 17 instance you can point the API at
- npm

### 1. Start PostgreSQL

```bash
git clone <this-repo>
cd <this-repo>
docker compose up -d
```

This builds `docker/postgres` (Postgres 17 + the init script that creates both `tickets_dev` and
`tickets_test`) and exposes it on `localhost:5432` with user/password `tickets`/`tickets`.

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env        # then set JWT_SECRET and SEED_ADMIN_PASSWORD
npx prisma migrate deploy   # create the tables
npm run seed                # admin user + 6 demo events
npm run dev                 # http://localhost:4000
```

Health check: `curl http://localhost:4000/api/health` → `{"status":"ok"}`.

The seed is idempotent and refuses to run with `NODE_ENV=production`. It creates the admin account
from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` and six demo events (four upcoming, one already
finished, one sold out). Use those credentials to sign in and see the admin dashboard.

`npx prisma migrate deploy` only applies migrations. If you are changing the schema yourself:

```bash
npx prisma migrate dev
```

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:4000
npm run dev                 # http://localhost:5173
```

The dev server proxies `/api` to `http://localhost:4000`, so leaving `VITE_API_URL` empty also works.
Open `http://localhost:5173`, register an account, and you land on the event feed.

### 4. Run the tests

```bash
cd backend && npm test      # needs Postgres (uses TEST_DATABASE_URL)
cd backend && npm run lint  # eslint + tsc --noEmit
cd frontend && npm test
cd frontend && npm run lint
```

Backend integration tests run against the real `tickets_test` database and truncate the tables
between tests; unit tests are pure. The test database needs the schema once:

```bash
cd backend
DATABASE_URL=postgresql://tickets:tickets@localhost:5432/tickets_test npx prisma migrate deploy
```

---

## API

Base URL `http://localhost:4000`. JSON everywhere; `204` responses have no body. Errors are
`{ "error": { "code": "...", "message": "..." } }`.

| Method | Path | Auth | Success |
|---|---|---|---|
| `POST` | `/api/auth/register` | — | `201 { user, accessToken }` + refresh cookie |
| `POST` | `/api/auth/login` | — | `200 { user, accessToken }` + refresh cookie |
| `POST` | `/api/auth/refresh` | refresh cookie | `200 { accessToken }` + rotated cookie |
| `POST` | `/api/auth/logout` | refresh cookie | `204`, cookie cleared |
| `GET` | `/api/events` | user | `200` paged list of upcoming events |
| `GET` | `/api/events/search` | user | `200` paged list (name, venue, category, from/to, minPrice/maxPrice, page) |
| `POST` | `/api/events` | admin | `201` event |
| `PUT` | `/api/events/:id` | admin | `200` event (capacity recomputes available seats) |
| `DELETE` | `/api/events/:id` | admin | `204` soft delete |
| `POST` | `/api/events/:id/add-seats` | admin | `200 { id, code, capacity, seatsAvailable }` |
| `POST` | `/api/events/:id/book` | user | `201` booking |
| `GET` | `/api/bookings/me` | user | `200` own bookings, newest first |
| `POST` | `/api/bookings/:id/cancel` | user | `200` cancelled booking |
| `GET` | `/api/health` | — | `200 { status: "ok" }` |

Error codes, validation rules and payload shapes are documented in full in
[`docs/api-contract.md`](docs/api-contract.md).

---

## Environment variables

**backend/.env**

| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | `development` | `production` enables `Secure` cookies and blocks seeding |
| `PORT` | `4000` | HTTP port |
| `DATABASE_URL` | — | PostgreSQL connection string (required) |
| `TEST_DATABASE_URL` | fallback to `DATABASE_URL` | Used when `NODE_ENV=test` |
| `JWT_SECRET` | — | Signs access tokens (required) |
| `JWT_EXPIRES_IN` | `15m` | Access token lifetime |
| `REFRESH_TOKEN_TTL_DAYS` | `7` | Refresh cookie `Max-Age` |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed browser origin |
| `SEED_ADMIN_EMAIL` | — | Admin account created by `npm run seed` |
| `SEED_ADMIN_PASSWORD` | — | Admin password (use a real one locally) |

**frontend/.env**

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_URL` | empty → use the dev proxy | API base URL |

`.env` files are git-ignored; `.env.example` documents every variable.

---

## Screenshots

Data model and flows:

![Entity relationship diagram](docs/screenshots/ERD-ticket.png)

![Use case diagram](docs/screenshots/usecase-ticket.png)

![Booking sequence diagram](docs/screenshots/sequence-ticket.png)



---

## Tests

Commands and per-run results are recorded in [`docs/test-reports.md`](docs/test-reports.md).

- **Backend** — 101 integration + unit tests across 12 files (2026-12-13 run), covering auth
  (register, login, refresh rotation, reuse revocation, logout, guards), event CRUD, search filters,
  booking concurrency (10 parallel requests for one remaining seat ⇒ exactly one success), cancellation
  rules, and the seat invariants.
- **Frontend** — 19 RTL + MSW tests (2026-12-13 run) covering the feed, search params, disabled Book
  states, the booking dialog (including a `409`), cancellation visibility, admin create/delete/add-seats,
  route guards, and the boot-refresh / retry-once session flow.

---

## Project docs

| File | Contents |
|---|---|
| [`docs/implementation-plan.md`](docs/implementation-plan.md) | Scope, decisions D1–D11, phases, test matrix, definition of done |
| [`docs/api-contract.md`](docs/api-contract.md) | Every endpoint, error code and invariant |
| [`docs/diagrams/erd.puml`](docs/diagrams/erd.puml) | Schema source of truth |
| [`docs/phases/`](docs/phases/) | One file per build phase: goal, scope, tests, decisions, tasks, exit criteria |
| [`docs/decision.md`](docs/decision.md) | Decision log with context and consequences |
| [`docs/assumptions.md`](docs/assumptions.md) | Gaps filled with reasonable defaults |
| [`docs/test-reports.md`](docs/test-reports.md) | One entry per test run |
| [`prompts/`](prompts/) | Raw AI session history, exported unedited |
| [Google Drive](https://drive.google.com/file/d/1V9dlb29mu43RBPr6sxBcnm4Ax3O8Y8BZ/view?usp=sharing) | Same agent chat history, shared as a Drive link |
| [`docs/frontend-design.md`](docs/frontend-design.md) | SPA routes, component tree and token usage |

---

## My AI Usage

### Tools

- **Pi** — an open-source coding agent — as the primary tool I developed with.
- **DeepSeek v4.1 Flash 1017** (open weights), served through **OpenRouter**, as the model driving it.
- The whole project ran inside a **Docker sandbox** on a **MacBook, M1 13-inch, 8 GB RAM**.

Total model spend for the entire project: roughly **$6–7**.

The unedited agent chat history is in [`prompts/`](prompts/) and also available as a Google Drive
link: [agent chat history](https://drive.google.com/file/d/1V9dlb29mu43RBPr6sxBcnm4Ax3O8Y8BZ/view?usp=sharing).

### How I used it

I did the planning with the agent first — the ERD, the use-case and sequence diagrams, the API
contract, the phase breakdown and the frontend design spec — and then worked phase by phase. From
phase 2 through phase 6 I mostly instructed the agent on what to build, reviewed what came back, and
either accepted it or asked for fixes. Commit messages follow the Conventional Commit convention with
an AI co-author trailer wherever the agent contributed.

The **major decisions were mine**: the PERN stack, JWT access tokens with a rotating opaque refresh
cookie, soft deletes for events, taking the event row lock before the booking row, capacity edits
deriving available seats instead of accepting an absolute number, the 50-per-page paging shape, and
the rule that the frontend never invents a capability the API doesn't have. At a few points I did
delegate judgement to the agent — mostly smaller implementation choices inside a module — and accepted
its recommendation.

### Running multiple sessions

I tried to run more than one agent session in parallel from phase 2 onwards, because the phases were
mostly independent. On an 8 GB M1 that did not hold up: memory pressure and the sandbox's resource
limits meant parallel sessions were unreliable, so in practice the work stayed mostly step by step,
one session at a time, with a handoff note between phases.

### Reflection

The model was decent but clearly not in the same league as something like Claude Opus: it needed a lot
of correction, it made plenty of mistakes, and a fair number of rounds went into fixing things it had
broken or half-finished — reviewer rounds are recorded per phase for that reason. The sandbox was
also a real constraint: no browser to look at the UI, limited tooling, slow installs and no ability to
run the frontend test suite against a working toolchain, which is why some of the frontend work was
verified by typecheck and lint rather than by executing the tests.

I started with the strict TDD loop — failing test commit, then implementation — and kept it through
the backend phases, because the seat and booking rules are exactly where tests earn their keep. As
time pressure grew, I dropped that discipline in places and prioritised finishing the project over
keeping every change test-first. If I did this again, I would keep the test-first habit for anything
touching money, seats or auth, and allow the agent only to generate boilerplate elsewhere.

Overall, AI made a project of this size reachable in the time I had. It did not make it free: the
planning, the review, the debugging of its mistakes, and the decision-making were still the work.
