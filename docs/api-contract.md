# API Contract

Base URL: `http://localhost:4000`. All requests and responses are JSON (`Content-Type: application/json`)
except `204` responses, which have no body.

## Authentication

- **Access token:** send `Authorization: Bearer <token>`. Lives 15 minutes.
- **Refresh token:** an opaque cookie named `refresh` with exactly these attributes — `HttpOnly`,
  `SameSite=Strict`, `Path=/api/auth`, `Max-Age` = `REFRESH_TOKEN_TTL_DAYS` days (7 by default), and
  `Secure` when `NODE_ENV=production`. Set by `register` and `login`, rotated by `refresh`, cleared by
  `logout`. Clients must send `credentials: "include"`.
- **Roles:** `USER` (default) and `ADMIN`. Admin routes answer `403` for a valid non-admin token and `401`
  for a missing or invalid one.
- The access token carries `{ sub, role }`; a role change takes effect on the next login or refresh.

## Error envelope

Every non-2xx response is:

```json
{ "error": { "code": "machine_readable_code", "message": "Human readable explanation" } }
```

| `code` | Status | When |
|---|---|---|
| `validation_error` | 400 | Payload or query fails validation |
| `invalid_range` | 400 | `from > to` or `minPrice > maxPrice` |
| `event_started` | 400 | Event start time has passed |
| `capacity_below_sold` | 400 | New capacity is below the confirmed ticket count |
| `capacity_overflow` | 400 | Adding seats would exceed the capacity limit |
| `unauthorized` | 401 | Missing, malformed or unverifiable access token |
| `invalid_credentials` | 401 | Wrong email or wrong password (identical for both) |
| `missing_token` | 401 | No refresh cookie |
| `invalid_token` | 401 | Expired or unknown refresh token |
| `token_revoked` | 401 | Replayed refresh token; the whole family is revoked |
| `forbidden` | 403 | Authenticated but not allowed (admin routes, other users' bookings) |
| `event_not_found` | 404 | Unknown, malformed or soft-deleted event id |
| `booking_not_found` | 404 | Unknown or malformed booking id |
| `code_taken` | 409 | Event code already exists (case-insensitive) |
| `email_taken` | 409 | Email already registered (case-insensitive) |
| `not_enough_seats` | 409 | Requested tickets exceed available seats |
| `already_cancelled` | 409 | Booking is already cancelled |
| `not_found` | 404 | Unknown route |
| `internal_error` | 500 | Unexpected failure; details are never leaked |

Seats never change on a failed booking or cancellation.

## Objects

**User**

```json
{ "id": "uuid", "email": "ada@example.com", "name": "Ada Lovelace", "role": "USER" }
```

**Event**

```json
{
  "id": "uuid",
  "code": "CONC-001",
  "name": "Arijit Live",
  "venue": "National Stadium",
  "category": "concert",
  "startsAt": "2027-03-15T19:00:00.000Z",
  "price": 49.99,
  "capacity": 500,
  "photoUrl": null,
  "seatsAvailable": 500,
  "deletedAt": null
}
```

**Booking**

```json
{
  "id": "uuid",
  "eventId": "uuid",
  "tickets": 2,
  "totalPrice": 99.98,
  "status": "CONFIRMED",
  "bookedAt": "2026-12-13T08:00:00.000Z"
}
```

Cancelling returns the same shape with `status: "CANCELLED"` and `cancelledAt` set.

**Paged list**

```json
{ "data": [], "page": 1, "limit": 50, "total": 0 }
```

`limit` is fixed at 50; `page` defaults to 1 and is capped at 100000.

## Auth endpoints

### `POST /api/auth/register` — public

```json
{ "email": "ada@example.com", "password": "correct-horse-battery", "name": "Ada Lovelace" }
```

`password` ≥ 8 characters. `email` is stored lower-cased. The account is always created as `USER`.

**201** → `{ "user": User, "accessToken": "..." }` plus the refresh cookie.
**400** `validation_error` · **409** `email_taken`.

### `POST /api/auth/login` — public

```json
{ "email": "ada@example.com", "password": "correct-horse-battery" }
```

**200** → `{ "user": User, "accessToken": "..." }` plus the refresh cookie.
**401** `invalid_credentials` — identical response for an unknown email and a wrong password.

### `POST /api/auth/refresh` — refresh cookie

No body. The cookie is required.

**200** → `{ "accessToken": "..." }` plus a rotated refresh cookie.
**401** `missing_token` · `invalid_token` (expired/unknown) · `token_revoked` (replay — the entire token
family is revoked, so the client must log in again).

### `POST /api/auth/logout` — refresh cookie

No body. Idempotent.

**204** with the cookie cleared. The presented token and its family are revoked; reusing it on `refresh`
returns **401**. The current access token stays valid until it expires (15 minutes).

## Event endpoints

### `GET /api/events` — user

Query: `page` (optional), `includeDeleted=true` (admin only).

By default: upcoming, non-deleted events ordered by `startsAt` ascending. With `includeDeleted=true` an
admin also receives soft-deleted events — including ones whose start time has passed — ordered after the
active rows (`deletedAt` ascending with NULLs first); the payload's `deletedAt` field distinguishes them.

**200** → paged list of Event. **401** `unauthorized`. **403** `forbidden` when a non-admin sends
`includeDeleted=true`.

### `GET /api/events/search` — user

Query params, all optional and ANDed:

| Param | Match |
|---|---|
| `name` | case-insensitive substring |
| `venue` | case-insensitive substring |
| `category` | exact, case-sensitive |
| `from`, `to` | inclusive bounds on `startsAt` (ISO date) |
| `minPrice`, `maxPrice` | inclusive bounds on `price` |
| `page` | page number |

Unknown query keys are ignored. Past and soft-deleted events never match.

**200** → paged list of Event. **400** `invalid_range` (inverted bounds) · `validation_error` (bad date,
non-finite price, page out of range). **401** `unauthorized`.

### `POST /api/events` — admin

```json
{
  "code": "conc-001",
  "name": "Arijit Live",
  "venue": "National Stadium",
  "category": "concert",
  "startsAt": "2027-03-15T19:00:00.000Z",
  "price": 49.99,
  "capacity": 500
}
```

`code` is stored upper-cased and is unique across all events, including soft-deleted ones. `capacity` ≥ 1,
`price` > 0. New events start with `seatsAvailable = capacity`. `photoUrl` is server-managed: it is
`null` until the photo-upload phase lands, and the client never sets it.

**201** → Event. **400** `validation_error` · **401** · **403** `forbidden` · **409** `code_taken`.

### `PUT /api/events/:id` — admin

Any subset of the create fields. `capacity` is the only way to change seat numbers here; it recomputes
`seatsAvailable = capacity − confirmed tickets` and is rejected when that would go negative.

**200** → Event. **400** `validation_error` / `capacity_below_sold` · **401** · **403** ·
**404** `event_not_found` · **409** `code_taken`.

### `DELETE /api/events/:id` — admin

Soft delete.

**204**. **401** · **403** · **404** `event_not_found` (also returned on a second delete).

### `POST /api/events/:id/add-seats` — admin

```json
{ "seats": 50 }
```

Raises `capacity` and `seatsAvailable` by the same amount. `seats` is an integer between 1 and 1,000,000,
and the resulting `capacity` may not exceed **100,000,000**; event creation and update enforce the same
ceiling.

**200** → `{ "id", "code", "capacity", "seatsAvailable" }`.
**400** `validation_error` / `capacity_overflow` · **401** · **403** · **404** `event_not_found`.

## Booking endpoints

### `POST /api/events/:id/book` — user

```json
{ "tickets": 2 }
```

`tickets` must be a JSON number, integer, ≥ 1. Seats are decremented atomically, so simultaneous requests
can never oversell; `totalPrice` is the price at booking time × tickets.

**201** → Booking. **400** `validation_error` / `event_started` · **401** ·
**404** `event_not_found` · **409** `not_enough_seats`.

### `GET /api/bookings/me` — user

Only the caller's bookings, newest first.

**200** → `{ "data": [ { ...Booking, "cancelledAt": null, "event": { "id", "code", "name", "venue", "startsAt" } } ] }`.
**401**.

### `POST /api/bookings/:id/cancel` — user

No body. Only the owner, only while `CONFIRMED`, only before `startsAt`. Seats return to the event and
`totalPrice` keeps its original value.

**200** → Booking with `status: "CANCELLED"` and `cancelledAt`.
**400** `event_started` · **401** · **403** `forbidden` (not the owner) ·
**404** `booking_not_found` · **409** `already_cancelled`.

## Health

### `GET /api/health` — public

**200** → `{ "status": "ok" }`.

## Invariants

- `capacity = seatsAvailable + SUM(tickets of CONFIRMED bookings)` after every operation.
- A failed booking or cancellation leaves `seatsAvailable` untouched.
- Booking and cancellation take the event row lock first, then the booking row, so the pair cannot
  deadlock.
