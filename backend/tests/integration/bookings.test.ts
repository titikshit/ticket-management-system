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
): Promise<{ id: string; price: number; seatsAvailable: number }> {
  const response = await api()
    .post("/api/events")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      code: `book-${randomUUID().slice(0, 8)}`,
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

async function book(eventId: string, tickets: unknown, token: string) {
  return api()
    .post(`/api/events/${eventId}/book`)
    .set("Authorization", `Bearer ${token}`)
    .send({ tickets });
}

describe("POST /api/events/:id/book", () => {
  it("books tickets, decrements seats and snapshots the price", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken, user } = await createTestUser();
    const event = await seedEvent(adminToken);

    const response = await book(event.id, 2, accessToken);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      eventId: event.id,
      tickets: 2,
      status: "CONFIRMED",
    });
    expect(response.body.totalPrice).toBeCloseTo(50);
    expect(response.body.id).toEqual(expect.any(String));

    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(8);

    const rows = await prisma.booking.findMany({ where: { eventId: event.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.userId).toBe(user.id);
    expect(rows[0]!.eventId).toBe(event.id);
  });

  it("allows booking the remaining seats exactly, then refuses the next attempt", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken } = await createTestUser();
    const event = await seedEvent(adminToken, { capacity: 3 });

    const first = await book(event.id, 3, accessToken);
    const second = await book(event.id, 1, accessToken);

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("not_enough_seats");
  });

  it("refuses more tickets than available and leaves seats untouched", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken } = await createTestUser();
    const event = await seedEvent(adminToken, { capacity: 2 });

    const response = await book(event.id, 3, accessToken);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("not_enough_seats");

    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(2);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
  });

  it.each([0, -1, 1.5, "2", null, undefined])(
    "rejects an invalid ticket count %j with 400",
    async (tickets) => {
      const { accessToken: adminToken } = await createTestAdmin();
      const { accessToken } = await createTestUser();
      const event = await seedEvent(adminToken);

      const response = await book(event.id, tickets, accessToken);

      expect(response.status).toBe(400);
      const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
      expect(stored.seatsAvailable).toBe(10);
    },
  );

  it("refuses a past event", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken } = await createTestUser();
    const event = await seedEvent(adminToken, { startsAt: daysFromNow(-1) });

    const response = await book(event.id, 1, accessToken);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("event_started");
  });

  it("returns 404 for an unknown or soft-deleted event", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken } = await createTestUser();
    const event = await seedEvent(adminToken);

    await api()
      .delete(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    const deleted = await book(event.id, 1, accessToken);
    const unknown = await book(randomUUID(), 1, accessToken);
    const malformed = await book("not-a-uuid", 1, accessToken);

    expect(deleted.status).toBe(404);
    expect(deleted.body.error.code).toBe("event_not_found");
    expect(unknown.status).toBe(404);
    expect(malformed.status).toBe(404);
  });

  it("keeps the original total price after the event price changes", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken } = await createTestUser();
    const event = await seedEvent(adminToken, { price: 25 });

    const booking = await book(event.id, 2, accessToken);
    expect(booking.status).toBe(201);

    await api()
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ price: 100 });

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booking.body.id } });
    expect(Number(stored.totalPrice)).toBe(50);
  });

  it("lets exactly one of ten simultaneous requests take the last seat", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken } = await createTestUser();
    const event = await seedEvent(adminToken, { capacity: 1 });

    const responses = await Promise.all(
      Array.from({ length: 10 }, () => book(event.id, 1, accessToken)),
    );

    const created = responses.filter((response) => response.status === 201);
    const conflicts = responses.filter((response) => response.status === 409);

    expect(created).toHaveLength(1);
    expect(conflicts).toHaveLength(9);

    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(0);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(1);
  });

  it("attributes the booking to the authenticated user", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken, user } = await createTestUser();
    const event = await seedEvent(adminToken);

    const response = await book(event.id, 1, accessToken);
    expect(response.status).toBe(201);

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: response.body.id } });
    expect(stored.userId).toBe(user.id);

    const other = await createTestUser();
    const otherBooking = await prisma.booking.findFirst({
      where: { userId: other.user.id as string },
    });
    expect(otherBooking).toBeNull();
  });

  it("lets five of ten simultaneous two-seat requests take five remaining seats", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const { accessToken } = await createTestUser();
    const event = await seedEvent(adminToken, { capacity: 5 });

    const responses = await Promise.all(
      Array.from({ length: 10 }, () => book(event.id, 1, accessToken)),
    );

    const created = responses.filter((response) => response.status === 201);
    const conflicts = responses.filter((response) => response.status === 409);

    expect(created).toHaveLength(5);
    expect(conflicts).toHaveLength(5);

    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(0);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(5);
  });

  it("requires authentication", async () => {
    const { accessToken: adminToken } = await createTestAdmin();
    const event = await seedEvent(adminToken);

    const response = await api().post(`/api/events/${event.id}/book`).send({ tickets: 1 });

    expect(response.status).toBe(401);
  });
});
