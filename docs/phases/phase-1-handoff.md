# Phase 1 — Handoff

Each role appends their handoff below after completing their work. Newest on top.

---

## Handoff format

```
### YYYY-MM-DD — Role

**Branch:** chore/phase-1-auth

**Status:** done | blocked | questions

**Summary:**
<2–3 lines: what was done, what remains, any blockers>

**Files changed:**
- path/to/file — what changed and why

**Questions for next role:**
- <question if any>

**Checklist:**
- [ ] All my commits pushed
- [ ] Tests pass / lint clean (as applicable)
- [ ] No secrets committed
- [ ] Handoff written before passing
```
---

### 2026-12-13 — Tester

**Branch:** chore/phase-1-auth

**Status:** done

**Summary:**
Test 1 written: `POST /api/auth/register` with a valid payload must return **201** with
`{ user: { id, email, name, role }, accessToken }` and an httpOnly, SameSite=Strict refresh
cookie. It fails red (404 instead of 201) because the route does not exist yet.

**Files changed:**
- `backend/tests/integration/auth-register.test.ts` — test 1 for the register success contract,
  plus assertions that no password/passwordHash leaks and that the refresh cookie has the right flags.

---

### 2026-12-13 — Coder

**Branch:** chore/phase-1-auth

**Status:** done

**Summary:**
Test 1 is green. Added User + RefreshToken models, migration, bcrypt hashing, JWT signing, register
controller/service/schema, auth routes wired into app.ts. Migration applied to both `tickets_dev` and
`tickets_test`. All tests pass, lint clean.

**Files changed:**
- `backend/prisma/schema.prisma` — added User, RefreshToken, Event, Booking models per ERD
- `backend/prisma/migrations/20261213013256_add_auth_models/` — initial schema migration
- `backend/src/lib/password.ts` — real bcrypt hash/verify (replaced stub)
- `backend/src/lib/jwt.ts` — real JWT sign/verify with env-based secret and expiry (replaced stub)
- `backend/src/modules/auth/schema.ts` — zod schemas for register input
- `backend/src/modules/auth/service.ts` — register logic: email lower-cased, uniqueness check, hash,
  user creation, JWT signing, refresh token creation
- `backend/src/modules/auth/controller.ts` — parse request, call service, set httpOnly SameSite=Strict
  refresh cookie, return 201
- `backend/src/modules/auth/routes.ts` — POST /api/auth/register
- `backend/src/app.ts` — wired auth router at /api/auth

**Notes for reviewer:**
- The refresh cookie path is set to `/api/auth` — only auth endpoints see it. This is intentional so
  the refresh endpoint can read it but other routes don't need the cookie.
- `require-auth.ts` and `require-admin.ts` are still stubs (not needed by test 1).
- The service has refresh-token helper functions (generate, hash, create) that are wired but not yet
  tested — they were built in preparation for the refresh test.
- Migration was applied to both databases manually (dev via migrate dev, test via migrate deploy).

**Checklist:**
- [x] All my commits pushed
- [x] Tests pass / lint clean
- [x] No secrets committed
- [x] Handoff written before passing

**Notes for coder:**
- The test uses a unique email per run and no DB truncation, so it reds on the missing route rather
  than on missing infrastructure. Local Postgres was unreachable in the tester session, so no
  DB-backed assertion has run yet.
- Cookie name must start with `refresh` (test matches `/^refresh/i`) and carry `HttpOnly` and
  `SameSite=Strict`.
- Tests 2–26 and task 13 (`tests/helpers/db.ts`) are still to be written by the tester in later passes.
- Tester persona updated per user instruction: commit locally only, never push.

**Questions for next role:**
- none

**Checklist:**
- [x] All my commits committed locally (not pushed — user instruction)
- [ ] Tests pass / lint clean (as applicable) — intentionally red per TDD
- [x] No secrets committed
- [x] Handoff written before passing
