import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { api } from "../helpers/client.js";
import { prisma } from "../../src/lib/prisma.js";
import { truncateTables } from "../helpers/db.js";

beforeEach(async () => {
  await truncateTables();
});

function makePayload(overrides: Partial<{ email: string; password: string; name: string }> = {}) {
  return {
    email: `ada-${randomUUID()}@example.com`,
    password: "correct-horse-battery",
    name: "Ada Lovelace",
    ...overrides,
  };
}

describe("POST /api/auth/register", () => {
  it("returns 201 with the created user, an access token and a refresh cookie", async () => {
    const validPayload = makePayload();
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

  it("rejects a duplicate email with 409 and an email_taken error envelope", async () => {
    const payload = makePayload();

    const first = await api().post("/api/auth/register").send(payload);
    expect(first.status).toBe(201);

    const duplicate = await api().post("/api/auth/register").send(payload);

    expect(duplicate.status).toBe(409);
    expect(duplicate.body).toEqual({
      error: { code: "email_taken", message: expect.any(String) },
    });
    expect(duplicate.body.error.message.length).toBeGreaterThan(0);
    expect(duplicate.body).not.toHaveProperty("user");
    expect(duplicate.body).not.toHaveProperty("accessToken");

    const cookies = duplicate.headers["set-cookie"] as unknown as string[] | undefined;
    expect(cookies).toBeUndefined();
  });

  it("rejects a case-variant duplicate email with 409 and stores email lower-cased", async () => {
    const mixedCaseEmail = `Ada-${randomUUID()}@Example.com`;

    const first = await api()
      .post("/api/auth/register")
      .send({ email: mixedCaseEmail, password: "correct-horse-battery", name: "Ada" });

    expect(first.status).toBe(201);
    expect(first.body.user.email).toBe(mixedCaseEmail.toLowerCase());

    const duplicate = await api()
      .post("/api/auth/register")
      .send({ email: mixedCaseEmail.toLowerCase(), password: "correct-horse-battery", name: "Ada" });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("email_taken");
  });

  it("rejects a missing name with 400, creates no user and sets no cookie", async () => {
    const { name: _name, ...payload } = makePayload();

    const response = await api().post("/api/auth/register").send(payload);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: { code: expect.any(String), message: expect.any(String) },
    });
    expect(response.body.error.code.length).toBeGreaterThan(0);
    expect(response.body.error.message.length).toBeGreaterThan(0);
    expect(response.body).not.toHaveProperty("user");
    expect(response.body).not.toHaveProperty("accessToken");

    const cookies = response.headers["set-cookie"] as unknown as string[] | undefined;
    expect(cookies).toBeUndefined();

    const created = await prisma.user.findUnique({ where: { email: payload.email } });
    expect(created).toBeNull();
  });

  it.each(["plainaddress", "ada@", "@example.com", "ada lovelace@example.com"])(
    "rejects the invalid email %s with 400 and creates no user",
    async (email) => {
      const response = await api().post("/api/auth/register").send(makePayload({ email }));

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: { code: expect.any(String), message: expect.any(String) },
      });
      expect(response.body).not.toHaveProperty("user");
      expect(response.body).not.toHaveProperty("accessToken");

      const cookies = response.headers["set-cookie"] as unknown as string[] | undefined;
      expect(cookies).toBeUndefined();

      const created = await prisma.user.findUnique({ where: { email } });
      expect(created).toBeNull();
    },
  );

  it.each(["", "a", "1234567"])(
    "rejects the short password %j with 400 and creates no user",
    async (password) => {
      const payload = makePayload({ password });

      const response = await api().post("/api/auth/register").send(payload);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: { code: expect.any(String), message: expect.any(String) },
      });
      expect(response.body).not.toHaveProperty("user");
      expect(response.body).not.toHaveProperty("accessToken");

      const cookies = response.headers["set-cookie"] as unknown as string[] | undefined;
      expect(cookies).toBeUndefined();

      const created = await prisma.user.findUnique({ where: { email: payload.email } });
      expect(created).toBeNull();
    },
  );

  it("accepts a password of exactly 8 characters", async () => {
    const payload = makePayload({ password: "12345678" });

    const response = await api().post("/api/auth/register").send(payload);

    expect(response.status).toBe(201);
    expect(response.body.accessToken).toEqual(expect.any(String));
  });
});
