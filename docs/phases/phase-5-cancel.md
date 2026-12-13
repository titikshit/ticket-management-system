# Phase 5 — Cancel, my bookings, add seats

## Goal

Users can see their own bookings and cancel one before it starts; admins can add seats. Lock order matches
Phase 4 (event row first, booking row second) so a concurrent book/cancel pair cannot deadlock.

## Scope

**In:** `GET /api/bookings/me`, `POST /api/bookings/:id/cancel`, `POST /api/events/:id/add-seats`.

**Out:** refunds, partial cancellation, cancelling after the start, admin views of other users' bookings.

## Tests

1. `GET /api/bookings/me` returns only the caller's bookings, newest first, with event details.
2. `GET /api/bookings/me` for a user with no bookings → empty list.
3. Cancel own confirmed booking before start → **200**, status `CANCELLED`, `cancelledAt` set,
   seats restored by the ticket count.
4. Cancel someone else's booking → **403** `forbidden`, booking untouched.
5. Cancel twice → **409** `already_cancelled`, seats restored only once.
6. Cancel after the event started → **400** `event_started`, seats untouched.
7. Cancel unknown id → **404**; malformed id → **404**.
8. Cancelling keeps `totalPrice` unchanged (the snapshot is history).
9. Two simultaneous cancels of the same booking → one 200, one 409, seats restored exactly once.
10. `POST /api/events/:id/add-seats` as admin → **200**, capacity and available seats both increase.
11. `add-seats` as non-admin → **403**; `seats` of 0, -1, 1.5, `"5"`, missing → **400**; unknown event → **404**.
12. Unauthenticated calls → **401**.

## Decisions

- **D33 — Lock order:** event row first, booking row second — the same order `book` uses.
- **D34 — Cancel rules:** owner only (403), confirmed only (409 `already_cancelled`), before `startsAt`
  (400 `event_started`). Seats return inside the same transaction that flips the status.
- **D35 — `add-seats`:** increases `capacity` and `seats_available` by the same amount, so the
  `capacity = seats_available + sold` invariant is preserved.
- **D36 — `bookings/me`:** only the caller's rows, newest first, each with the event's name/venue/start.

## Tasks

1. `bookings/schema.ts` — `addSeatsSchema`.
2. `bookings/service.ts` — `listMyBookings`, `cancelBooking`, `addSeats`.
3. `bookings/controller.ts` + `routes.ts`.
4. Tests 1–12.
5. Test-report entry.

## Exit criteria

- 12 test groups pass, including the double-cancel race.
- `npm run lint` clean.
- Invariant `capacity = seats_available + sold` holds after every operation.
- One review round at phase end.
