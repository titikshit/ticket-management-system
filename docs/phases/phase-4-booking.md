# Phase 4 — Booking

Superseded by phase-5-cancel.

## Goal

An authenticated user can book tickets. Seats are decremented atomically so simultaneous requests can
never oversell, and the booking records the price at booking time.

## Scope

**In:** `POST /api/events/:id/book` with `{ tickets }`, atomic seat decrement, price snapshot,
`bookings` rows with status `CONFIRMED`, failure classification (400 / 404 / 409).

**Out:** cancellation, `GET /api/bookings/me`, `add-seats` (Phase 5), payments, UI (Phase 6).

## Tests

1. Booking 2 tickets → **201** with `{ id, eventId, tickets, totalPrice, status: "CONFIRMED", bookedAt }`,
   seats drop by 2, one booking row.
2. Booking exactly the remaining seats succeeds; the next booking attempt gets 409.
3. Booking more than available → **409** `not_enough_seats`, seats unchanged, no booking row.
4. `tickets` of `0`, `-1`, `1.5`, `"2"`, missing → **400**, seats unchanged.
5. Past event → **400** `event_started`.
6. Unknown or soft-deleted event → **404** `event_not_found`.
7. Price snapshot: after an admin raises the price, an existing booking keeps its original `totalPrice`.
8. **Concurrency:** 10 simultaneous requests for the last seat → exactly one 201, nine 409, seats 0,
   exactly one booking row.
9. Unauthenticated request → **401**.

## Decisions

- **D30 — Atomic decrement:** one conditional `UPDATE … SET seats_available = seats_available - n
  WHERE seats_available >= n AND starts_at > now() AND deleted_at IS NULL RETURNING price`, then the
  booking insert in the same transaction. A zero-row update is classified by re-reading the event.
- **D31 — Price snapshot:** `totalPrice = price_at_booking × tickets`, stored as `numeric(10,2)`.
- **D32 — Error codes:** `not_enough_seats` 409, `event_started` 400, `event_not_found` 404,
  `validation_error` 400. Seats never change on a failed booking.

## Tasks

1. `bookings/schema.ts` — `{ tickets: int ≥ 1 }`.
2. `bookings/service.ts` — the transaction and failure classification.
3. `bookings/controller.ts` + `routes.ts` — mounted under `/api/events/:id/book`.
4. Tests 1–9, with test 8 committed red first.
5. Test-report entry.

## Exit criteria

- 9 test groups pass, including the last-seat race.
- `npm run lint` clean.
- No seats lost or created by a failed request.
- One review round at phase end.
