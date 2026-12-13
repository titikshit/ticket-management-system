# Phase 1 — Auth

Superseded by phase-2-events.

Supersedes: Phase 0 (scaffold — auth endpoints add routes and middleware to the shell).

## Goal

Users can register, log in, and maintain a session through short-lived access tokens rotated by
httpOnly refresh cookies. Protected routes reject unauthenticated and non-admin requests.

## Scope

**In:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`,
`POST /api/auth/logout`, `requireAuth` middleware, `requireAdmin` middleware, admin seed script,
Prisma models for `User` and `RefreshToken` (matching `docs/diagrams/erd.puml`), password hashing
(bcrypt), JWT sign/verify, refresh rotation with family revocation.

**Out:** Event/booking endpoints, role promotion endpoints, UI login forms, token storage in the SPA
(Phase 6).

## Tests (written failing first by the Tester)

### Auth — register
1. `POST /api/auth/register` with valid payload → **201**, returns `{ user: { id, email, name, role }, accessToken }`, sets refresh cookie.
2. `POST /api/auth/register` with duplicate email → **409**, body `{ error: { code: "email_taken", message } }`.
3. `POST /api/auth/register` with missing name → **400**.
4. `POST /api/auth/register` with invalid email → **400**.
5. `POST /api/auth/register` with short password (< 8 chars) → **400**.
6. `POST /api/auth/register` — returned user has `role: "USER"` (not admin).

### Auth — login
7. `POST /api/auth/login` with correct credentials → **200**, returns `{ user, accessToken }`, sets refresh cookie.
8. `POST /api/auth/login` with wrong password → **401**.
9. `POST /api/auth/login` with non-existent email → **401** (same message as wrong password, no information leak).
10. `POST /api/auth/login` — returned user includes `id`, `email`, `name`, `role`.

### Auth — refresh
11. `POST /api/auth/refresh` with a valid refresh cookie → **200**, returns new `{ accessToken }`, new cookie (rotated).
12. `POST /api/auth/refresh` with an expired token → **401**.
13. `POST /api/auth/refresh` with a replayed (already used) token → **401**, and all tokens in the same family are revoked (subsequent attempts with any family token also fail).
14. `POST /api/auth/refresh` with no cookie → **401**.

### Auth — logout
15. `POST /api/auth/logout` with a valid refresh cookie → **204**, cookie cleared, token marked used.
16. `POST /api/auth/logout` with no cookie → **204** (idempotent).

### Middleware
17. `GET /api/events` without `Authorization` header → **401**, body `{ error: { code: "unauthorized", message } }`.
18. `GET /api/events` with `Bearer invalidtoken` → **401**.
19. `POST /api/events` (admin-only) with a non-admin token → **403**.
20. `POST /api/events` with no token → **401**.

### Password hashing (unit)
21. `hashPassword` produces a different hash each time for the same password.
22. `verifyPassword` returns `true` for the correct password, `false` otherwise.

### JWT (unit)
23. `signToken` produces a string containing two dots (three-part JWT).
24. `verifyToken` returns the payload for a valid token.
25. `verifyToken` throws/returns null for an expired token.
26. `verifyToken` throws/returns null for a tampered token.

## Decisions

- **D18 — Auth module structure:** `src/modules/auth/` with `routes.ts`, `controller.ts`, `service.ts`,
  `schema.ts`. The service owns bcrypt + JWT + refresh logic; the controller calls the service and
  sets/clears cookies; the routes wire them.
- **D19 — Refresh token storage:** `refresh_tokens` table with `token_hash` (SHA-256 of the opaque
  token), `family_id` (uuid, same for every token in a rotation chain), `used_at`, `expires_at`.
  Rotation: mark used, insert new row, return new token. Reuse: if `used_at` is set, mark the whole
  `family_id` as revoked (`revoked_at = now()`).
- **D20 — Access token payload:** `{ sub: user.id, role: "USER" | "ADMIN" }`, signed with HS256,
  `exp` from `JWT_EXPIRES_IN`.
- **D21 — Error responses for auth:** all 400/401/403 errors use the `{ error: { code, message } }`
  envelope. Login failures use `code: "invalid_credentials"` regardless of whether the email or
  password was wrong.

## Tasks

1. Add `User` and `RefreshToken` models to `prisma/schema.prisma` (match ERD).
2. Run `prisma migrate dev --name add-auth-models` (schema change — this is the task).
3. Create `src/modules/auth/schema.ts` (zod schemas for register/login/refresh).
4. Create `src/lib/password.ts` (hash + verify via bcrypt).
5. Create `src/lib/jwt.ts` (sign + verify access tokens).
6. Create `src/modules/auth/service.ts` (register, login, refresh rotation, logout, family revocation).
7. Create `src/modules/auth/controller.ts` (parse request, call service, set/clear cookies).
8. Create `src/modules/auth/routes.ts` (wire routes to controller).
9. Create `src/middleware/require-auth.ts` (verify JWT from `Authorization` header, attach `req.user`).
10. Create `src/middleware/require-admin.ts` (check `req.user.role === "ADMIN"`, else 403).
11. Wire routes into `app.ts`, register middleware.
12. Create `prisma/seed.ts` (admin user + 6 demo events).
13. Update `tests/helpers/db.ts` to truncate all tables.
14. Add `tests/helpers/auth.ts` (factory that creates a user and returns a valid access token).

## Exit criteria

- All tests 1–26 pass, committed as `test:` before the implementation that fixed them.
- `npm test` green in backend, `npm run lint` clean.
- `npm run dev` boots and the auth endpoints answer correctly (manual curl check).
- Refresh rotation and family revocation proven by tests (13).
- Seed script creates an admin user usable by later phases.
- Handoff written to `docs/phases/phase-1-handoff.md` by each role before passing.