import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { api } from "../helpers/client.js";
import { createTestAdmin, createTestUser } from "../helpers/auth.js";
import { truncateTables } from "../helpers/db.js";
import { prisma } from "../../src/lib/prisma.js";

beforeEach(async () => {
  await truncateTables();
});

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

async function seedEvent(
  adminToken: string,
  overrides: Record<string, unknown> = {},
): Promise<{ id: string; capacity: number; seatsAvailable: number }> {
  const response = await api()
    .post("/api/events")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      code: `cancel-${randomUUID().slice(0, 8)}`,
      name: "Jazz Night",
      venue: "Blue Note",
      category: "concert",
      startsAt: daysFromNow(10),
      price: 25,
      capacity: 10,
      ...overrides,
    });

  expect(response.status).toBe(201);
  return response.body;
}

async function book(eventId: string, tickets: number, token: string) {
  const response = await api()
    .post(`/api/events/${eventId}/book`)
    .set("Authorization", `Bearer ${token}`)
    .send({ tickets });

  expect(response.status).toBe(201);
  return response.body as { id: string; totalPrice: number };
}

function cancel(bookingId: string, token: string) {
  return api().post(`/api/bookings/${bookingId}/cancel`).set("Authorization", `Bearer ${token}`);
}

async function invariantHolds(eventId: string): Promise<boolean> {
  const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
  const sold = await prisma.booking.aggregate({
    where: { eventId, status: "CONFIRMED" },
    _sum: { tickets: true },
  });

  return event.capacity === event.seatsAvailable + (sold._sum.tickets ?? 0);
}

describe("GET /api/bookings/me", () => {
  it("returns only the caller's bookings, newest first", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken, user } = await createTestUser();
    const other = await createTestUser();
    const first = await seedEvent(adminToken, { name: "First" });
    const second = await seedEvent(adminToken, { name: "Second" });

    const older = await book(first.id, 1, accessToken);
    const newer = await book(second.id, 2, accessToken);
    await book(first.id, 1, other.accessToken);

    const response = await api().get("/api/bookings/me").set("Authorization", `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.data.map((b: { id: string }) => b.id)).toEqual([newer.id, older.id]);
    expect(response.body.data[0].event).toMatchObject({ name: "Second", venue: "Blue Note" });
    expect(response.body.data.every((b: { userId?: string }) => b.userId === undefined)).toBe(true);

    const stored = await prisma.booking.findMany({ where: { userId: user.id as string } });
    expect(stored).toHaveLength(2);
  });

  it("returns an empty list for a user with no bookings", async () => {
    const { accessToken } = await createTestUser();

    const response = await api().get("/api/bookings/me").set("Authorization", `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
  });
});

describe("POST /api/bookings/:id/cancel", () => {
  it("cancels a confirmed booking and restores the seats", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken } = await createTestUser();
    const event = await seedEvent(adminToken);
    const booking = await book(event.id, 3, accessToken);

    const response = await cancel(booking.id, accessToken);

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("CANCELLED");
    expect(response.body.cancelledAt).toEqual(expect.any(String));
    expect(response.body.totalPrice).toBeCloseTo(booking.totalPrice);

    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(10);
    expect(await invariantHolds(event.id)).toBe(true);
  });

  it("refuses to cancel someone else's booking", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const event = await seedEvent(adminToken);
    const booking = await book(event.id, 2, owner.accessToken);

    const response = await cancel(booking.id, intruder.accessToken);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("forbidden");

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(stored.status).toBe("CONFIRMED");
    const eventRow = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(eventRow.seatsAvailable).toBe(8);
  });

  it("refuses a second cancel and restores seats only once", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken } = await createTestUser();
    const event = await seedEvent(adminToken);
    const booking = await book(event.id, 2, accessToken);

    const first = await cancel(booking.id, accessToken);
    const second = await cancel(booking.id, accessToken);

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("already_cancelled");

    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(10);
    expect(await invariantHolds(event.id)).toBe(true);
  });

  it("refuses cancellation once the event has started", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken } = await createTestUser();
    const event = await seedEvent(adminToken);
    const booking = await book(event.id, 2, accessToken);

    await prisma.event.update({
      where: { id: event.id },
      data: { startsAt: daysFromNow(-1) },
    });

    const response = await cancel(booking.id, accessToken);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("event_started");
    expect(await invariantHolds(event.id)).toBe(true);

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    expect(stored.status).toBe("CONFIRMED");
  });

  it("returns 404 for unknown and malformed ids", async () => {
    const { accessToken } = await createTestUser();

    const unknown = await cancel(randomUUID(), accessToken);
    const malformed = await cancel("not-a-uuid", accessToken);

    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("booking_not_found");
    expect(malformed.status).toBe(404);
  });

  it("lets exactly one of two simultaneous cancels through", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken } = await createTestUser();
    const event = await seedEvent(adminToken);
    const booking = await book(event.id, 2, accessToken);

    const responses = await Promise.all([
      cancel(booking.id, accessToken),
      cancel(booking.id, accessToken),
    ]);

    expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
    expect(responses.filter((r) => r.status === 409)).toHaveLength(1);

    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(10);
    expect(await invariantHolds(event.id)).toBe(true);
  });
});

describe("POST /api/events/:id/add-seats", () => {
  it("adds seats to capacity and availability for an admin", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const event = await seedEvent(adminToken);

    const response = await api()
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ capacity: 60, seatsAvailable: 60 });
    expect(await invariantHolds(event.id)).toBe(true);
  });

  it("keeps the invariant when seats are added after a booking", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken } = await createTestUser();
    const event = await seedEvent(adminToken);
    await book(event.id, 4, accessToken);

    const response = await api()
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 5 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ capacity: 15, seatsAvailable: 11 });
    expect(response.body.seatsAvailable + 4).toBe(response.body.capacity);
    expect(await invariantHolds(event.id)).toBe(true);
  });

  it("rejects non-admins, invalid counts and unknown events", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken } = await createTestUser();
    const event = await seedEvent(adminToken);

    const forbidden = await api()
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ seats: 5 });

    const invalid = await Promise.all(
      [0, -1, 1.5, "5", null].map((seats) =>
        api()
          .post(`/api/events/${event.id}/add-seats`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ seats }),
      ),
    );

    const unknown = await api()
      .post(`/api/events/${randomUUID()}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 5 });

    expect(forbidden.status).toBe(403);
    expect(invalid.every((response) => response.status === 400)).toBe(true);
    expect(unknown.status).toBe(404);
  });

  it("rejects an oversized seat request with 400", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const event = await seedEvent(adminToken);

    const tooMany = await api()
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 2_000_000_000 });

    const overflow = await api()
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 1_000_000 });

    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error.code).toBe("validation_error");
    expect(overflow.status).toBe(200);

    const second = await api()
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 1_000_000 });

    expect(second.status).toBe(200);
    expect(await invariantHolds(event.id)).toBe(true);
  });

  it("rejects a seat addition that would exceed the capacity ceiling", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const event = await seedEvent(adminToken, { capacity: 100_000_000 });
    expect(event.capacity).toBe(100_000_000);

    const response = await api()
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 1 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("capacity_overflow");

    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.capacity).toBe(100_000_000);
    expect(await invariantHolds(event.id)).toBe(true);
  });

  it("requires authentication", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken } = await createTestUser();
    const event = await seedEvent(adminToken);
    const booking = await book(event.id, 1, accessToken);

    const addSeats = await api().post(`/api/events/${event.id}/add-seats`).send({ seats: 1 });
    const myBookings = await api().get("/api/bookings/me");
    const cancel = await api().post(`/api/bookings/${booking.id}/cancel`);

    expect(addSeats.status).toBe(401);
    expect(myBookings.status).toBe(401);
    expect(cancel.status).toBe(401);
  });
});
