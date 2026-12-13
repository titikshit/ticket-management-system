# Frontend Design — Ticket Management System

Buildable spec for the React SPA. Derived from the planning interview (F1–F13), the supplied
`homepage-sample.html`, the design tokens, and `docs/api-contract.md`.

## Goal

A single-page app that looks like the supplied sample, works at every token breakpoint, speaks only to the
existing API, and never promises a capability the backend lacks.

## Constraints

- **Tokens are absolute.** `--color-*: initial` removes Tailwind's palette, so every colour is `ink`,
  `muted`, `line`, `surface`, `soft`, `accent` or `accent-soft`. No arbitrary hex values.
- **No shadows** (`--shadow-*: initial`). Depth comes from 1px `line` borders.
- **No backend changes now**, except the nullable `photoUrl` field (see Photo).
- **No build-time assets beyond the approved font.** `@fontsource/plus-jakarta-sans`, weights 400/500/600/700.
- One review round, one build pass.

## Routes

| Route | Access | Purpose |
|---|---|---|
| `/` | public | Home: header, search, chips, carousel, full results grid |
| `/login` | guest only | Sign in |
| `/register` | guest only | Create account |
| `/my-bookings` | authenticated | Own bookings with cancel |
| `/admin/events` | `ADMIN` | Event dashboard |

Booking happens in a **dialog** from a card — there is no detail page.

## Component tree

```
App (QueryClientProvider, RouterProvider, Toaster)
└── Layout
    ├── Header            wordmark · nav (My bookings, Admin) · Sign in / account menu
    ├── RouteGuard        requireAuth / requireAdmin / guestOnly
    └── <Outlet/>

HomePage
├── SearchBar            56px pill, 760px max, debounced -> name? / venue?
├── ChipRow              date presets + category chips, horizontal scroll
├── SectionHeading       "Popular events" + "See all"
├── Carousel             arrows (hidden when the track fits), arrow-key scrollable
│   └── EventCard        photo | gradient, date chip, heart, title, venue, "From ₹x"
├── ResultsGrid          EventCard skeleton | empty | error strip + Retry | grid
├── LoadMoreButton       appends the next 50
└── BookDialog           summary, -/+ stepper, live total, confirm, inline 409

EventCard
├── Photo                3:4, photoUrl or CategoryGradient
├── DateChip             32px
├── HeartButton          44px, aria-pressed, visual only
└── Caption              title 20px · venue 14px muted · "From ₹x" 14px

MyBookingsPage
└── BookingRow           event name, date, tickets, total, status · Cancel (when allowed)

AdminEventsPage
├── EventsTable          responsive: table ≥700px, stacked cards below
├── EventFormDialog      create/edit: code, name, venue, category, startsAt, price, capacity
├── DeleteDialog         confirmation, destructive
└── AddSeatsDialog       integer input, 1..1,000,000
```

## Token usage map

| Element | Value |
|---|---|
| Page | `bg-surface`, max width `--container-page` (1264px), 32px side padding |
| Header | min-height `--size-header` (80px), wordmark 24px/700/`tracking-tight` |
| Body text | `text-base`/`text-ink`; secondary `text-muted` |
| Search pill | height `--size-search`, `radius-pill`, 1px `line`, placeholder `muted` |
| Chips | height `--size-chip`, `radius-pill`; active = `accent-soft` fill + `accent` text |
| Section heading | `text-3xl`, `leading-heading`, `tracking-heading`, 600 |
| Card | `radius-card`, photo `aspect-[3/4]`, gap `--space-card-gap` (24px) |
| Caption | inset `--space-card-pad` (20px), scrim bottom fade |
| Date chip | 32px, `radius-sm`, `surface` at 92% alpha |
| Heart / arrows | 44px / 40px, `radius-pill`, 1px `line` on `surface` |
| Buttons | min height `--size-button` (44px), `radius-pill`, primary `accent` + white text |
| Focus | `outline: var(--focus-ring)`, `outline-offset: var(--focus-offset)` |

## Page behaviour

### Home

1. **Search** — input is debounced 300 ms; typing filters via `name` (falls back to `venue` when the
   query matches a venue). Empty input clears the filter.
2. **Chips** — `All dates | This weekend | Next 30 days` map to `from`/`to`; category chips map to
   `category` (exact, so the visible label must match the stored value). Only one date preset and one
   category can be active; chips carry `aria-pressed`.
3. **Carousel** — shows the first 8 results; arrows appear only when the track overflows; the track is
   focusable and scrolls with ← →.
4. **Results grid** — hidden until "See all" is pressed; then renders every loaded result, 4/3/2/1.3
   per row at ≥1000/700/480/<480.
5. **Load more** — appends page 2, 3, … until `data.length >= total`.

### Event card

- Photo: `event.photoUrl` when present, otherwise a deterministic gradient derived from `category`
  (e.g. concert = warm, conference = cool, sports = green, theatre = plum) with the category name in
  12px uppercase `tracking-label` at the caption's top-right.
- Date chip: day number 500, month 12px uppercase.
- Book button: label is `Book` normally, `Sold out` when `seatsAvailable === 0`, `Started` when
  `startsAt <= now`; disabled in both cases.
- Heart: toggles fill to `accent` locally, `aria-pressed`, no request, resets on navigation.

### Book dialog

- Summary: title, venue, date, `seatsAvailable` remaining.
- Stepper: `−` / count / `+`, clamped to `1..seatsAvailable`, `aria-live="polite"` on the count.
- Live total: `price × count`, formatted with the rupee prefix.
- Confirm → `POST /api/events/:id/book { tickets }`.
  - 201 → close, toast "Booked N tickets", refresh the events queries and `bookings/me`.
  - 409 → inline message "Only N seats are left" and refetch the event.
  - 401 → the shared interceptor refreshes once, then redirects to `/login`.
- Focus is trapped, `Esc` closes, focus returns to the triggering button.

### My bookings

- Rows ordered by `bookedAt` descending, each showing status.
- `Cancel` appears only when `status === "CONFIRMED"` and the event has not started.
- Cancel → `POST /api/bookings/:id/cancel`; on success the row flips to `CANCELLED` and the events
  cache is invalidated so seats reappear on the home page.

### Admin

- Table columns: code, name, venue, category, starts, price, capacity, available, actions.
- Actions: Edit, Add seats, Delete (confirmation dialog).
- Below 700px the table becomes stacked cards with the same actions.
- Non-admins: no nav link, and `/admin/events` redirects to `/` via the guard.

### Auth

- Login and register are standalone centred cards (max 420px) on `surface`.
- After success, return to the route the guard bounced the user from (`location.state.from`), else `/`.
- Refresh failure anywhere: clear the in-memory token, redirect to `/login`, show "Session expired".

## Data layer

- **Access token in memory only** (module variable). Never `localStorage`.
- `fetch` wrapper: `credentials: "include"`, JSON, attaches `Authorization` when a token exists.
- On 401: call `POST /api/auth/refresh` once, retry the original request; a second 401 clears the token
  and redirects.
- TanStack Query keys: `["events", filters]`, `["events", "search", filters]`, `["bookings", "me"]`.
  Mutations invalidate `["events"]` and `["bookings", "me"]`.
- `AuthProvider` exposes `{ user, login, logout, isAdmin }`; boot tries one silent refresh.

## States

| Area | Loading | Empty | Error |
|---|---|---|---|
| Carousel / grid | skeleton cards (3:4 blocks) | "No events match these filters" + Clear filters | inline strip + Retry |
| My bookings | skeleton rows | "No bookings yet" + Browse events | inline strip + Retry |
| Admin table | skeleton rows | "No events yet" + New event | inline strip + Retry |
| Dialog submit | button spinner, inputs disabled | — | inline error text |
| Session | silent refresh on boot | — | redirect + notice |

## Accessibility (pragmatic set)

- Dialogs: focus trap, initial focus on the first control, `Esc` closes, focus returns to the opener.
- Carousel: `role="region"`, `tabIndex=0`, ← → scroll, arrows have labels and `disabled` states.
- Chips and heart: `aria-pressed`.
- Icon-only buttons: `aria-label`.
- Toasts and inline errors: `aria-live="polite"`; destructive confirmations use `role="alertdialog"`.
- Focus ring: `outline: var(--focus-ring); outline-offset: var(--focus-offset)` on every interactive
  element, never removed.
- Reduced motion: honour `prefers-reduced-motion` by dropping the 200ms transitions.

## Photo (decision and follow-up)

- **Now:** `events.photoUrl` exists as a nullable column and appears in the event JSON. Nothing sets it;
  the card falls back to the gradient. The admin form has **no** photo control.
- **Later (R2 phase):** ERD update → migration already covers the column → upload endpoint using the AWS
  S3 SDK against Cloudflare R2 → admin form gains a file input → the card needs **no change** because it
  already renders `photoUrl` when present.
- Reject non-image uploads and cap size at ~5 MB in that phase.

## API mapping

| UI action | Request |
|---|---|
| Home load | `GET /api/events?page=1` |
| Search / chips | `GET /api/events/search?name&venue&category&from&to&page` |
| Load more | same endpoint, `page+1` |
| Book | `POST /api/events/:id/book` `{ tickets }` |
| My bookings | `GET /api/bookings/me` |
| Cancel | `POST /api/bookings/:id/cancel` |
| Admin list | `GET /api/events?page=1` (upcoming) plus `GET /api/events/search` for past/deleted visibility where needed |
| Create event | `POST /api/events` |
| Edit event | `PUT /api/events/:id` |
| Delete event | `DELETE /api/events/:id` |
| Add seats | `POST /api/events/:id/add-seats` |
| Login / register / refresh / logout | `/api/auth/*` |

## Test scope (~10 RTL + MSW)

1. Login returns to the intercepted route.
2. Refresh failure redirects to `/login` with the expired notice.
3. Chip selection puts `category` / `from` / `to` on the request.
4. Book dialog posts `{ tickets }` and closes with a toast.
5. Book dialog 409 shows the inline message and refetches.
6. Sold-out card renders a disabled `Sold out` button.
7. Started event renders a disabled `Started` button.
8. Cancel updates the row and refreshes events.
9. Non-admin is redirected away from `/admin/events`.
10. Heart toggles `aria-pressed` and issues no request.

## Build order (Phase 6)

1. Tokens + font + layout shell + `api/client.ts` + `AuthProvider`.
2. Home: search, chips, carousel, grid, skeletons, empty/error states.
3. Event card + booking dialog + toasts.
4. Auth pages + guards + return-to.
5. My bookings + cancel.
6. Admin dashboard + dialogs.
7. MSW handlers + the ten tests; coverage note in `docs/test-reports.md`.
