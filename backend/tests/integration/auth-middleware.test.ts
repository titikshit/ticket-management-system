import { describe, expect, it } from "vitest";
import { api } from "../helpers/client.js";

describe("auth middleware", () => {
  it("rejects GET /api/events without an Authorization header", async () => {
    const response = await api().get("/api/events");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: "unauthorized", message: expect.any(String) },
    });
    expect(response.body.error.message.length).toBeGreaterThan(0);
  });
});
