import { beforeEach, describe, expect, it } from "vitest";
import { api } from "../helpers/client.js";
import { createTestAdmin } from "../helpers/auth.js";
import { truncateTables } from "../helpers/db.js";

beforeEach(async () => {
  await truncateTables();
});

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

async function seedEvents(token: string) {
  const events = [
    {
      code: "JAZZ-01",
      name: "Jazz Night",
      venue: "Blue Note",
      category: "concert",
      startsAt: daysFromNow(10),
      price: 25,
      capacity: 100,
    },
    {
      code: "ROCK-01",
      name: "Rock Festival",
      venue: "Madison Hall",
      category: "concert",
      startsAt: daysFromNow(20),
      price: 75,
      capacity: 500,
    },
    {
      code: "TECH-01",
      name: "Tech Summit",
      venue: "Convention Center",
      category: "conference",
      startsAt: daysFromNow(30),
      price: 150,
      capacity: 1000,
    },
    {
      code: "THEATRE-01",
      name: "Hamlet",
      venue: "Royal Theatre",
      category: "theatre",
      startsAt: daysFromNow(40),
      price: 40,
      capacity: 200,
    },
  ];

  for (const event of events) {
    const response = await api()
      .post("/api/events")
      .set("Authorization", `Bearer ${token}`)
      .send(event);

    expect(response.status).toBe(201);
  }

  return events;
}

async function search(token: string, query: string) {
  return api().get(`/api/events/search${query}`).set("Authorization", `Bearer ${token}`);
}

describe("GET /api/events/search", () => {
  it("returns every upcoming event when no filter is given", async () => {
    const { accessToken } = await createTestAdmin();
    await seedEvents(accessToken);

    const response = await search(accessToken, "");

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(4);
    expect(response.body).toMatchObject({ page: 1, limit: 50 });
    expect(response.body.data.map((event: { code: string }) => event.code)).toEqual([
      "JAZZ-01",
      "ROCK-01",
      "TECH-01",
      "THEATRE-01",
    ]);
  });

  it("filters by name case-insensitively on a substring", async () => {
    const { accessToken } = await createTestAdmin();
    await seedEvents(accessToken);

    const response = await search(accessToken, "?name=jazz");

    expect(response.body.total).toBe(1);
    expect(response.body.data[0].code).toBe("JAZZ-01");
  });

  it("filters by venue case-insensitively on a substring", async () => {
    const { accessToken } = await createTestAdmin();
    await seedEvents(accessToken);

    const response = await search(accessToken, "?venue=theatre");

    expect(response.body.total).toBe(1);
    expect(response.body.data[0].code).toBe("THEATRE-01");
  });

  it("filters by category exactly, not case-insensitively", async () => {
    const { accessToken } = await createTestAdmin();
    await seedEvents(accessToken);

    const exact = await search(accessToken, "?category=concert");
    const wrongCase = await search(accessToken, "?category=Concert");

    expect(exact.body.total).toBe(2);
    expect(wrongCase.body.total).toBe(0);
  });

  it("treats date bounds as inclusive", async () => {
    const { accessToken } = await createTestAdmin();
    const events = await seedEvents(accessToken);
    const jazzStart = events[0]!.startsAt;

    const inclusive = await search(
      accessToken,
      `?from=${encodeURIComponent(jazzStart)}&to=${encodeURIComponent(jazzStart)}`,
    );

    expect(inclusive.body.total).toBe(1);
    expect(inclusive.body.data[0].code).toBe("JAZZ-01");
  });

  it("treats price bounds as inclusive", async () => {
    const { accessToken } = await createTestAdmin();
    await seedEvents(accessToken);

    const response = await search(accessToken, "?minPrice=25&maxPrice=75");

    expect(response.body.data.map((event: { code: string }) => event.code)).toEqual([
      "JAZZ-01",
      "ROCK-01",
      "THEATRE-01",
    ]);
  });

  it("combines every filter with AND", async () => {
    const { accessToken } = await createTestAdmin();
    await seedEvents(accessToken);

    const response = await search(
      accessToken,
      `?name=rock&venue=madison&category=concert&minPrice=50&maxPrice=100&from=${encodeURIComponent(daysFromNow(15))}&to=${encodeURIComponent(daysFromNow(25))}`,
    );

    expect(response.body.total).toBe(1);
    expect(response.body.data[0].code).toBe("ROCK-01");
  });

  it("returns an empty page when nothing matches", async () => {
    const { accessToken } = await createTestAdmin();
    await seedEvents(accessToken);

    const response = await search(accessToken, "?name=opera");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ data: [], total: 0 });
  });

  it("rejects inverted ranges and malformed values with 400", async () => {
    const { accessToken } = await createTestAdmin();
    await seedEvents(accessToken);

    const invertedDates = await search(
      accessToken,
      `?from=${encodeURIComponent(daysFromNow(30))}&to=${encodeURIComponent(daysFromNow(10))}`,
    );
    const invertedPrices = await search(accessToken, "?minPrice=100&maxPrice=50");
    const badPrice = await search(accessToken, "?minPrice=abc");
    const badDate = await search(accessToken, "?from=not-a-date");
    const infinitePrice = await search(accessToken, "?maxPrice=Infinity");
    const overflowingPrice = await search(accessToken, "?maxPrice=1e400");
    const hugePage = await search(accessToken, "?page=99999999999999999999");

    expect(invertedDates.status).toBe(400);
    expect(invertedDates.body.error.code).toBe("invalid_range");
    expect(invertedPrices.status).toBe(400);
    expect(invertedPrices.body.error.code).toBe("invalid_range");
    expect(badPrice.status).toBe(400);
    expect(badDate.status).toBe(400);
    expect(infinitePrice.status).toBe(400);
    expect(infinitePrice.body.error.code).toBe("validation_error");
    expect(overflowingPrice.status).toBe(400);
    expect(hugePage.status).toBe(400);
    expect(hugePage.body.error.code).toBe("validation_error");
  });

  it("ignores unknown query keys", async () => {
    const { accessToken } = await createTestAdmin();
    await seedEvents(accessToken);

    const response = await search(accessToken, "?colour=red&sortBy=price");

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(4);
  });

  it("paginates in pages of 50", async () => {
    const { accessToken } = await createTestAdmin();

    for (let index = 0; index < 55; index += 1) {
      const response = await api()
        .post("/api/events")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          code: `BULK-${String(index).padStart(3, "0")}`,
          name: `Bulk Event ${index}`,
          venue: "Bulk Venue",
          category: "concert",
          startsAt: daysFromNow(5 + index),
          price: 10,
          capacity: 10,
        });

      expect(response.status).toBe(201);
    }

    const firstPage = await search(accessToken, "");
    const secondPage = await search(accessToken, "?page=2");

    expect(firstPage.body.total).toBe(55);
    expect(firstPage.body.data).toHaveLength(50);
    expect(secondPage.body.data).toHaveLength(5);
    expect(secondPage.body.total).toBe(55);
  });

  it("excludes past and soft-deleted events", async () => {
    const { accessToken } = await createTestAdmin();
    await seedEvents(accessToken);

    const past = await api()
      .post("/api/events")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        code: "PAST-01",
        name: "Jazz Past",
        venue: "Blue Note",
        category: "concert",
        startsAt: daysFromNow(-5),
        price: 25,
        capacity: 10,
      });

    const deleted = await api()
      .post("/api/events")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        code: "GONE-01",
        name: "Jazz Gone",
        venue: "Blue Note",
        category: "concert",
        startsAt: daysFromNow(15),
        price: 25,
        capacity: 10,
      });

    await api()
      .delete(`/api/events/${deleted.body.id}`)
      .set("Authorization", `Bearer ${accessToken}`);

    const response = await search(accessToken, "?name=jazz");

    expect(past.status).toBe(201);
    expect(response.body.total).toBe(1);
    expect(response.body.data[0].code).toBe("JAZZ-01");
  });

  it("requires authentication", async () => {
    const response = await api().get("/api/events/search");

    expect(response.status).toBe(401);
  });
});
