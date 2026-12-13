import { describe, expect, it } from "vitest";
import { api } from "./helpers/client.js";

describe("GET /api/health", () => {
  it("returns ok without authentication", async () => {
    const response = await api().get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});
