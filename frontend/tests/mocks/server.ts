import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import { adminUser, makeBooking, makeEvent, memberUser } from "./data";

export const requests: { url: string; method: string; body: unknown }[] = [];

function record(request: Request): void {
  const url = new URL(request.url);
  requests.push({ url: url.pathname + url.search, method: request.method, body: undefined });
}

export function resetRequests(): void {
  requests.length = 0;
}

let bookingCancelled = false;

export function resetMockState(): void {
  bookingCancelled = false;
}

export const server = setupServer(
  http.post("/api/auth/refresh", () => HttpResponse.json({ accessToken: "test-token" })),

  http.post("/api/auth/login", async ({ request }) => {
    const body = (await request.json()) as { email: string };
    const user = body.email.startsWith("admin") ? adminUser : memberUser;
    return HttpResponse.json({ user, accessToken: "test-token" });
  }),

  http.post("/api/auth/logout", () => new HttpResponse(null, { status: 204 })),

  http.get("/api/events", ({ request }) => {
    record(request);
    return HttpResponse.json({ data: [makeEvent()], page: 1, limit: 50, total: 1 });
  }),

  http.get("/api/events/search", ({ request }) => {
    record(request);
    return HttpResponse.json({ data: [makeEvent()], page: 1, limit: 50, total: 1 });
  }),

  http.post("/api/events/:id/book", async ({ request }) => {
    const body = (await request.json()) as { tickets: number };
    requests.push({ url: "/api/events/:id/book", method: "POST", body });
    return HttpResponse.json({
      id: "55555555-5555-5555-5555-555555555555",
      eventId: "33333333-3333-3333-3333-333333333333",
      tickets: body.tickets,
      totalPrice: body.tickets * 25,
      status: "CONFIRMED",
      bookedAt: new Date().toISOString(),
    });
  }),

  http.get("/api/bookings/me", () =>
    HttpResponse.json({
      data: [
        makeBooking(
          bookingCancelled
            ? { status: "CANCELLED", cancelledAt: new Date().toISOString() }
            : {},
        ),
      ],
    }),
  ),

  http.post("/api/bookings/:id/cancel", () => {
    bookingCancelled = true;
    return HttpResponse.json({
      ...makeBooking(),
      status: "CANCELLED",
      cancelledAt: new Date().toISOString(),
    });
  }),
);
