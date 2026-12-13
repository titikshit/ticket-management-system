import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { api } from "../helpers/client.js";
import { createTestAdmin, createTestUser } from "../helpers/auth.js";
import { truncateTables } from "../helpers/db.js";
import { prisma } from "../../src/lib/prisma.js";

beforeEach(async () => {
  await truncateTables();
});

function futureDate(daysFromNow = 30): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function eventPayload(overrides: Record<string, unknown> = {}) {
  return {
    code: `evt-${randomUUID().slice(0, 8)}`,
    name: "Arijit Live",
    venue: "National Stadium",
    category: "concert",
    startsAt: futureDate(),
    price: 49.99,
    capacity: 100,
    ...overrides,
  };
}

async function createEventAsAdmin(token: string, overrides: Record<string, unknown> = {}) {
  const response = await api()
    .post("/api/events")
    .set("Authorization", `Bearer ${token}`)
    .send(eventPayload(overrides));

  return response;
}

describe("POST /api/events", () => {
  it("creates an event for an admin", async () => {
    const { accessToken } = await createTestAdmin();

    const response = await createEventAsAdmin(accessToken, { code: "conc-001" });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      code: "CONC-001",
      name: "Arijit Live",
      capacity: 100,
      seatsAvailable: 100,
    });
    expect(response.body.id).toEqual(expect.any(String));
    expect(response.body.price).toBeCloseTo(49.99);
    expect(response.body.photoUrl).toBeNull();
  });

  it("returns a stored photo url when one is set", async () => {
    const { accessToken } = await createTestAdmin();
    const created = await createEventAsAdmin(accessToken, { code: "photo-01" });
    expect(created.status).toBe(201);

    const photoUrl = "https://cdn.example.com/events/photo-01.jpg";
    await prisma.event.update({ where: { id: created.body.id }, data: { photoUrl } });

    const list = await api().get("/api/events").set("Authorization", `Bearer ${accessToken}`);

    expect(list.status).toBe(200);
    expect(list.body.data[0].photoUrl).toBe(photoUrl);
  });

  it("rejects a non-admin with 403", async () => {
    const { accessToken } = await createTestUser();

    const response = await createEventAsAdmin(accessToken);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("forbidden");
  });

  it("rejects a duplicate code, including case variants", async () => {
    const { accessToken } = await createTestAdmin();

    const first = await createEventAsAdmin(accessToken, { code: "dupe-01" });
    expect(first.status).toBe(201);

    const sameCode = await createEventAsAdmin(accessToken, { code: "DUPE-01" });

    expect(sameCode.status).toBe(409);
    expect(sameCode.body.error.code).toBe("code_taken");
  });

  it("rejects invalid payloads with 400", async () => {
    const { accessToken } = await createTestAdmin();

    const cases = [
      { price: 0 },
      { price: -5 },
      { capacity: 0 },
      { capacity: -1 },
      { name: "" },
      { venue: "" },
      { category: "" },
      { startsAt: "not-a-date" },
    ];

    for (const override of cases) {
      const response = await createEventAsAdmin(accessToken, override);
      expect(response.status, JSON.stringify(override)).toBe(400);
    }
  });
});

describe("PUT /api/events/:id", () => {
  async function seedEvent(token: string) {
    const created = await createEventAsAdmin(token, { code: "upd-01", capacity: 10 });
    expect(created.status).toBe(201);
    return created.body;
  }

  it("updates event details for an admin", async () => {
    const { accessToken } = await createTestAdmin();
    const event = await seedEvent(accessToken);

    const response = await api()
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ name: "Renamed", venue: "New Venue", price: 60 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ name: "Renamed", venue: "New Venue", capacity: 10 });
    expect(response.body.price).toBeCloseTo(60);
  });

  it("returns 404 for an unknown id and 403 for a non-admin", async () => {
    const { accessToken } = await createTestAdmin();
    const { accessToken: userToken } = await createTestUser();
    const event = await seedEvent(accessToken);

    const missing = await api()
      .put(`/api/events/${randomUUID()}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ name: "Nope" });

    const forbidden = await api()
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ name: "Nope" });

    expect(missing.status).toBe(404);
    expect(forbidden.status).toBe(403);
  });

  it("rejects a duplicate code on update", async () => {
    const { accessToken } = await createTestAdmin();
    await seedEvent(accessToken);
    const second = await createEventAsAdmin(accessToken, { code: "upd-02" });

    const response = await api()
      .put(`/api/events/${second.body.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ code: "UPD-01" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("code_taken");
  });

  it("recomputes available seats from capacity and keeps sold tickets", async () => {
    const { accessToken } = await createTestAdmin();
    const event = await seedEvent(accessToken);

    const { id: userId } = await prisma.user
      .create({
        data: { email: `buyer-${randomUUID()}@example.com`, passwordHash: "x", name: "Buyer" },
      })
      .then((user) => ({ id: user.id }));

    await prisma.booking.create({
      data: {
        userId,
        eventId: event.id,
        tickets: 4,
        totalPrice: 199.96,
        status: "CONFIRMED",
      },
    });

    const grow = await api()
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ capacity: 20 });

    expect(grow.status).toBe(200);
    expect(grow.body.seatsAvailable).toBe(16);

    const shrinkBelowSold = await api()
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ capacity: 3 });

    expect(shrinkBelowSold.status).toBe(400);
    expect(shrinkBelowSold.body.error.code).toBe("capacity_below_sold");

    const afterRejection = await prisma.event.findUnique({ where: { id: event.id } });
    expect(afterRejection?.seatsAvailable).toBe(16);
  });
});

describe("DELETE /api/events/:id", () => {
  it("soft-deletes an event and keeps its bookings", async () => {
    const { accessToken } = await createTestAdmin();
    const created = await createEventAsAdmin(accessToken, { code: "del-01" });
    const { id: userId } = await prisma.user.create({
      data: { email: `buyer-${randomUUID()}@example.com`, passwordHash: "x", name: "Buyer" },
    });

    await prisma.booking.create({
      data: { userId, eventId: created.body.id, tickets: 1, totalPrice: 49.99 },
    });

    const response = await api()
      .delete(`/api/events/${created.body.id}`)
      .set("Authorization", `Bearer ${accessToken}`);

    expect(response.status).toBe(204);

    const stored = await prisma.event.findUnique({ where: { id: created.body.id } });
    expect(stored?.deletedAt).not.toBeNull();
    expect(await prisma.booking.count({ where: { eventId: created.body.id } })).toBe(1);

    const list = await api().get("/api/events").set("Authorization", `Bearer ${accessToken}`);
    expect(list.body.data.map((event: { id: string }) => event.id)).not.toContain(created.body.id);
  });

  it("returns 404 when deleting twice", async () => {
    const { accessToken } = await createTestAdmin();
    const created = await createEventAsAdmin(accessToken, { code: "del-02" });

    const first = await api()
      .delete(`/api/events/${created.body.id}`)
      .set("Authorization", `Bearer ${accessToken}`);
    const second = await api()
      .delete(`/api/events/${created.body.id}`)
      .set("Authorization", `Bearer ${accessToken}`);

    expect(first.status).toBe(204);
    expect(second.status).toBe(404);
  });
});

describe("GET /api/events?includeDeleted=true", () => {
  it("returns soft-deleted events to an admin", async () => {
    const { accessToken } = await createTestAdmin();
    const kept = await createEventAsAdmin(accessToken, { code: "keep-01" });
    const removed = await createEventAsAdmin(accessToken, { code: "gone-01" });
    await api()
      .delete(`/api/events/${removed.body.id}`)
      .set("Authorization", `Bearer ${accessToken}`);

    const withoutParam = await api().get("/api/events").set("Authorization", `Bearer ${accessToken}`);
    const withParam = await api()
      .get("/api/events?includeDeleted=true")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(withoutParam.body.total).toBe(1);
    expect(withoutParam.body.data[0].id).toBe(kept.body.id);

    expect(withParam.status).toBe(200);
    expect(withParam.body.total).toBe(2);

    expect(withParam.body.data.map((event: { id: string }) => event.id)).toEqual([
      kept.body.id,
      removed.body.id,
    ]);
    expect(withParam.body.data[0].deletedAt).toBeNull();
    expect(withParam.body.data[1].deletedAt).toEqual(expect.any(String));
  });

  it("includes deleted events that have already started", async () => {
    const { accessToken } = await createTestAdmin();
    const past = await createEventAsAdmin(accessToken, {
      code: "past-del",
      startsAt: new Date(Date.now() - 86_400_000).toISOString(),
    });
    await api()
      .delete(`/api/events/${past.body.id}`)
      .set("Authorization", `Bearer ${accessToken}`);

    const defaultList = await api().get("/api/events").set("Authorization", `Bearer ${accessToken}`);
    const withParam = await api()
      .get("/api/events?includeDeleted=true")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(defaultList.body.total).toBe(0);
    expect(withParam.body.total).toBe(1);
    expect(withParam.body.data[0].id).toBe(past.body.id);
    expect(withParam.body.data[0].deletedAt).toEqual(expect.any(String));
  });

  it("refuses the parameter for a non-admin", async () => {
    const { accessToken } = await createTestUser();

    const response = await api()
      .get("/api/events?includeDeleted=true")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("forbidden");
  });
});

describe("GET /api/events", () => {
  it("lists only upcoming, non-deleted events ordered by start time", async () => {
    const { accessToken } = await createTestAdmin();
    const { accessToken: userToken } = await createTestUser();

    await createEventAsAdmin(accessToken, { code: "list-1", startsAt: futureDate(60) });
    await createEventAsAdmin(accessToken, { code: "list-2", startsAt: futureDate(10) });
    await createEventAsAdmin(accessToken, {
      code: "list-past",
      startsAt: new Date(Date.now() - 86_400_000).toISOString(),
    });
    const deleted = await createEventAsAdmin(accessToken, { code: "list-del" });
    await api()
      .delete(`/api/events/${deleted.body.id}`)
      .set("Authorization", `Bearer ${accessToken}`);

    const response = await api().get("/api/events").set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ page: 1, limit: 50, total: 2 });
    expect(response.body.data.map((event: { code: string }) => event.code)).toEqual([
      "LIST-2",
      "LIST-1",
    ]);
  });
});

describe("event id validation", () => {
  it("returns 404 instead of 500 for a malformed id", async () => {
    const { accessToken } = await createTestAdmin();

    const put = await api()
      .put("/api/events/not-a-uuid")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ name: "Nope" });

    const del = await api()
      .delete("/api/events/not-a-uuid")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(put.status).toBe(404);
    expect(put.body.error.code).toBe("event_not_found");
    expect(del.status).toBe(404);
    expect(del.body.error.code).toBe("event_not_found");
  });
});
