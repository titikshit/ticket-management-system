import { beforeEach, describe, expect, it } from "vitest";
import { api } from "../helpers/client.js";
import { createTestUser } from "../helpers/auth.js";
import { truncateTables } from "../helpers/db.js";

beforeEach(async () => {
  await truncateTables();
});

describe("auth middleware", () => {
  it("rejects GET /api/events without an Authorization header", async () => {
    const response = await api().get("/api/events");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: "unauthorized", message: expect.any(String) },
    });
    expect(response.body.error.message.length).toBeGreaterThan(0);
  });

  it.each(["Bearer invalidtoken", "Bearer not.a.jwt", "Bearer ", "invalidtoken"])(
    "rejects GET /api/events with the Authorization header %j",
    async (header) => {
      const response = await api().get("/api/events").set("Authorization", header);

      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: { code: "unauthorized", message: expect.any(String) },
      });
    },
  );

  it("forbids POST /api/events for a non-admin token", async () => {
    const { accessToken, user } = await createTestUser();
    expect(user.role).toBe("USER");

    const response = await api()
      .post("/api/events")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({});

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      error: { code: "forbidden", message: expect.any(String) },
    });
    expect(response.body).not.toHaveProperty("event");
  });

  it("rejects POST /api/events without a token before checking admin", async () => {
    const response = await api().post("/api/events").send({});

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: "unauthorized", message: expect.any(String) },
    });
  });

  it("allows a valid token on GET /api/events and returns not_implemented", async () => {
    const { accessToken } = await createTestUser();

    const response = await api()
      .get("/api/events")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(response.status).toBe(501);
    expect(response.body.error.code).toBe("not_implemented");
  });
});
