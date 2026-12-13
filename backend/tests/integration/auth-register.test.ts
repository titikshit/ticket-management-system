import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { api } from "../helpers/client.js";

const validPayload = {
  email: `ada-${randomUUID()}@example.com`,
  password: "correct-horse-battery",
  name: "Ada Lovelace",
};

describe("POST /api/auth/register", () => {
  it("returns 201 with the created user, an access token and a refresh cookie", async () => {
    const response = await api().post("/api/auth/register").send(validPayload);

    expect(response.status).toBe(201);

    expect(response.body.user).toMatchObject({
      email: validPayload.email,
      name: validPayload.name,
    });
    expect(response.body.user.id).toEqual(expect.any(String));
    expect(response.body.user.role).toEqual(expect.any(String));
    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(response.body.accessToken.length).toBeGreaterThan(0);

    expect(response.body.user).not.toHaveProperty("password");
    expect(response.body.user).not.toHaveProperty("passwordHash");

    const cookies = response.headers["set-cookie"] as unknown as string[];
    expect(cookies).toBeDefined();

    const refreshCookie = cookies.find((cookie) => /^refresh/i.test(cookie));
    expect(refreshCookie).toBeDefined();
    expect(refreshCookie).toMatch(/HttpOnly/i);
    expect(refreshCookie).toMatch(/SameSite=Strict/i);
    expect(refreshCookie).not.toMatch(/^refresh=[;\s]*$/i);
  });
});
