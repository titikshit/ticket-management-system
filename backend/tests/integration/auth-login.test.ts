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

  const cookies = response.headers["set-cookie"] as unknown as string[] | undefined;
  const registerCookieHeader = cookies?.find((c) => /^refresh/i.test(c));
  const registerCookieValue = registerCookieHeader?.match(/^refresh=([^;]+)/)?.[1];

  return { payload, user: response.body.user, registerCookie: registerCookieValue };
}

describe("POST /api/auth/login", () => {
  it("returns 200 with the user, an access token and a refresh cookie", async () => {
    const { payload, user, registerCookie } = await registerUser();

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

    const cookieValue = refreshCookie?.match(/^refresh=([^;]+)/)?.[1];
    expect(cookieValue).toBeDefined();
    expect(cookieValue!.length).toBeGreaterThan(0);

    expect(cookieValue).not.toBe(registerCookie);

    const userCount = await prisma.user.count();
    expect(userCount).toBe(1);

    const tokenCount = await prisma.refreshToken.count();
    expect(tokenCount).toBe(2);
  });

  it("rejects a wrong password with 401 and issues no token", async () => {
    const { payload } = await registerUser();

    const response = await api()
      .post("/api/auth/login")
      .send({ email: payload.email, password: "wrong-horse-battery" });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: "invalid_credentials", message: expect.any(String) },
    });
    expect(response.body.error.message.length).toBeGreaterThan(0);
    expect(response.body).not.toHaveProperty("user");
    expect(response.body).not.toHaveProperty("accessToken");

    const cookies = response.headers["set-cookie"] as unknown as string[] | undefined;
    expect(cookies).toBeUndefined();

    const tokenCount = await prisma.refreshToken.count();
    expect(tokenCount).toBe(1);
  });

  it("rejects an unknown email with the same 401 body as a wrong password", async () => {
    const { payload } = await registerUser();

    const wrongPassword = await api()
      .post("/api/auth/login")
      .send({ email: payload.email, password: "wrong-horse-battery" });

    const unknownEmail = await api()
      .post("/api/auth/login")
      .send({ email: `nobody-${randomUUID()}@example.com`, password });

    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect(unknownEmail.body.error.code).toBe("invalid_credentials");
    expect(unknownEmail.body).not.toHaveProperty("user");
    expect(unknownEmail.body).not.toHaveProperty("accessToken");

    const cookies = unknownEmail.headers["set-cookie"] as unknown as string[] | undefined;
    expect(cookies).toBeUndefined();
  });

  it("returns a user object with exactly id, email, name and role", async () => {
    const { payload, user } = await registerUser();

    const response = await api()
      .post("/api/auth/login")
      .send({ email: payload.email, password });

    expect(response.status).toBe(200);
    expect(Object.keys(response.body.user).sort()).toEqual(["email", "id", "name", "role"]);
    expect(response.body.user).toEqual({
      id: user.id,
      email: payload.email,
      name: payload.name,
      role: expect.any(String),
    });
  });
});
