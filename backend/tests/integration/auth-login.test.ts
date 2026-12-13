import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { api } from "../helpers/client.js";
import { prisma } from "../../src/lib/prisma.js";
import { truncateTables } from "../helpers/db.js";

const password = "correct-horse-battery";

beforeEach(async () => {
  await truncateTables();
});

async function registerUser() {
  const payload = {
    email: `ada-${randomUUID()}@example.com`,
    password,
    name: "Ada Lovelace",
  };

  const response = await api().post("/api/auth/register").send(payload);

  if (response.status !== 201) {
    throw new Error(`register failed with ${response.status}`);
  }

  return { payload, user: response.body.user };
}

describe("POST /api/auth/login", () => {
  it("returns 200 with the user, an access token and a refresh cookie", async () => {
    const { payload, user } = await registerUser();

    const response = await api()
      .post("/api/auth/login")
      .send({ email: payload.email, password });

    expect(response.status).toBe(200);

    expect(response.body.user).toMatchObject({
      id: user.id,
      email: payload.email,
      name: payload.name,
      role: user.role,
    });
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

    const userCount = await prisma.user.count();
    expect(userCount).toBe(1);
  });
});
