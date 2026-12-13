# AGENTS.md

## Project

Event Ticket Booking System — a TDD kata submission. PERN stack: Express + Prisma + PostgreSQL API,
React + Vite + Tailwind SPA, in `backend/` and `frontend/` as separate packages.
Schema source of truth: `docs/diagrams/erd.puml`. Plan: `docs/implementation-plan.md`.

## Commands

Postgres (dev + test) comes from the root compose file:

```
docker compose up -d
```

Backend (`backend/`):

```
npm install
npm run dev
npm test
npm run lint
npx prisma migrate dev      # only when the task is explicitly about the schema
npx prisma migrate deploy   # apply pending migrations only; never rewrites existing ones
npm run seed
```

Frontend (`frontend/`):

```
npm install
npm run dev
npm test
npm run lint
```

## Layout

- `backend/src/modules/<domain>/` — routes, controller, service, schema per domain (`auth`, `events`, `bookings`)
- `backend/tests/` — `unit/` for pure rules, `integration/` for HTTP against real Postgres
- `frontend/src/{api,auth,components,pages}/` — API client, auth state, UI, routes
- `docs/` — decision log, assumptions, test reports, diagrams, screenshots, and `phases/` (one file per build phase)
- `prompts/` — exported AI session history, verbatim

## Conventions

- **Commits:** always produced through the `gcommit` skill — Conventional Commit type, short imperative
  subject, 1–2 line body, `Co-authored-by` trailer when AI assisted.
- **Logs:** real decisions go to `docs/decision.md`, gaps filled with defaults to `docs/assumptions.md`,
  and every test run to `docs/test-reports.md` — all via the `doclog` skill and its templates.
- **Branches:** `docs/<topic>` for documentation, `<type>/<topic>` for code, one concern per branch.
  Always check the current branch (`git branch --show-current`) before staging or committing, and commit
  only to the branch the task belongs to.
- **Phases:** all code work happens in phases from `docs/implementation-plan.md`. Each phase has one file
  in `docs/phases/` containing exactly: **Goal, Scope, Tests, Decisions, Tasks, Exit criteria**.
  - A phase's decisions live **only** in that phase file and are the source of truth for that phase.
  - A later phase supersedes an earlier one: mark the old phase `superseded by phase-N` and change
    nothing else in it. Never rewrite history.
  - Each phase gets **one review round**; the coder applies the requested changes and the user makes
    the merge call.
- **TDD:** red → green → refactor. A failing test commit precedes the implementation commit. Tests are
  written first and belong in the phase file before the code exists.
- **SOLID:** SRP — one reason to change per module/service; OCP — extend via new code, not edits to
  stable paths; LSP — implementations stay substitutable for their interfaces; ISP — small,
  purpose-specific interfaces; DIP — depend on abstractions, inject Prisma/JWT/clock into services.

## Guardrails

- **No comments in code.** Only add one when explicitly asked.
- **Never touch migrations.** Do not create, edit or delete migration files, and do not run
  schema-altering commands unless the task is explicitly about the schema.
- **No dependency changes without asking** — installs, upgrades, removals, or new dev tooling.
- **New migrations are applied, not rewritten.** Use `prisma migrate deploy` to add migrations that do not
  affect existing ones; existing migration files stay untouched.
- **Never commit secrets.** No `.env`, tokens, keys or credentials. `.env.example` documents variables.
- **Never edit `prompts/`.** History is exported verbatim; redact only credentials and local paths.
- **Unclear or unverifiable ⇒ stop.** Leave the uncertain part out and list it as a question at the end
  rather than guessing.
- **The ERD is the schema source of truth.** Code and migrations follow it; if it changes, it changes first.
