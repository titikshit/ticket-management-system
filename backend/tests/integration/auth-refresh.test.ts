import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { api } from "../helpers/client.js";
import { prisma } from "../../src/lib/prisma.js";
import { truncateTables } from "../helpers/db.js";

const password = "correct-horse-battery";

beforeEach(async () => {
  await truncateTables();
});

function cookiePair(setCookie?: string): string {
  const pair = setCookie?.split(";")[0]?.trim();
  if (!pair) throw new Error("expected a refresh cookie");

  return pair;
}

function cookieValue(setCookie?: string): string {
  return cookiePair(setCookie).slice(cookiePair(setCookie).indexOf("=") + 1);
}

async function registerAndLogin() {
  const payload = {
    email: `ada-${randomUUID()}@example.com`,
    password,
    name: "Ada Lovelace",
  };

  const register = await api().post("/api/auth/register").send(payload);
  expect(register.status).toBe(201);

  const login = await api()
    .post("/api/auth/login")
    .send({ email: payload.email, password });
  expect(login.status).toBe(200);

  const cookies = login.headers["set-cookie"] as unknown as string[];
  const refreshCookie = cookies.find((cookie) => /^refresh/i.test(cookie));
  const registerCookies = register.headers["set-cookie"] as unknown as string[];
  const registerCookie = registerCookies.find((cookie) => /^refresh/i.test(cookie));

  return {
    refreshCookie: cookiePair(refreshCookie),
    refreshValue: cookieValue(refreshCookie),
    registerCookie: cookiePair(registerCookie),
  };
}

describe("POST /api/auth/refresh", () => {
  it("returns a new access token and rotates the refresh cookie", async () => {
    const { refreshCookie, refreshValue } = await registerAndLogin();
    const tokensBefore = await prisma.refreshToken.count();

    const response = await api().post("/api/auth/refresh").set("Cookie", refreshCookie);

    expect(response.status).toBe(200);
    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(response.body.accessToken.length).toBeGreaterThan(0);
    expect(response.body).not.toHaveProperty("user");

    const cookies = response.headers["set-cookie"] as unknown as string[];
    expect(cookies).toBeDefined();

    const rotatedCookie = cookies.find((cookie) => /^refresh/i.test(cookie));
    expect(rotatedCookie).toBeDefined();
    expect(rotatedCookie).toMatch(/HttpOnly/i);
    expect(rotatedCookie).toMatch(/SameSite=Strict/i);
    expect(cookieValue(rotatedCookie)).not.toBe(refreshValue);

    const tokensAfter = await prisma.refreshToken.count();
    expect(tokensAfter).toBe(tokensBefore + 1);

    const used = await prisma.refreshToken.findMany({ where: { usedAt: { not: null } } });
    expect(used).toHaveLength(1);
  });

  it("rejects an expired refresh token with 401 and rotates nothing", async () => {
    const { refreshCookie } = await registerAndLogin();
    const tokensBefore = await prisma.refreshToken.count();

    await prisma.refreshToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const response = await api().post("/api/auth/refresh").set("Cookie", refreshCookie);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: expect.any(String), message: expect.any(String) },
    });
    expect(response.body).not.toHaveProperty("accessToken");

    const cookies = response.headers["set-cookie"] as unknown as string[] | undefined;
    expect(cookies).toBeUndefined();

    const tokensAfter = await prisma.refreshToken.count();
    expect(tokensAfter).toBe(tokensBefore);
  });

  it("revokes the whole family when a used refresh token is replayed", async () => {
    const { refreshCookie, registerCookie } = await registerAndLogin();

    const first = await api().post("/api/auth/refresh").set("Cookie", refreshCookie);
    expect(first.status).toBe(200);

    const rotated = (first.headers["set-cookie"] as unknown as string[]).find((cookie) =>
      /^refresh/i.test(cookie),
    );
    const rotatedCookie = cookiePair(rotated);

    const replay = await api().post("/api/auth/refresh").set("Cookie", refreshCookie);
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toEqual(expect.any(String));

    const cookies = replay.headers["set-cookie"] as unknown as string[] | undefined;
    expect(cookies).toBeUndefined();

    const afterReplay = await api().post("/api/auth/refresh").set("Cookie", rotatedCookie);
    expect(afterReplay.status).toBe(401);

    const revoked = await prisma.refreshToken.count({ where: { revokedAt: { not: null } } });
    expect(revoked).toBe(2);

    const otherFamily = await api().post("/api/auth/refresh").set("Cookie", registerCookie);
    expect(otherFamily.status).toBe(200);
  });

  it("allows only one of two concurrent refreshes with the same cookie", async () => {
    const { refreshCookie } = await registerAndLogin();

    const [first, second] = await Promise.all([
      api().post("/api/auth/refresh").set("Cookie", refreshCookie),
      api().post("/api/auth/refresh").set("Cookie", refreshCookie),
    ]);

    const ok = [first, second].filter((r) => r.status === 200);
    const unauthorized = [first, second].filter((r) => r.status === 401);

    expect(ok).toHaveLength(1);
    expect(unauthorized).toHaveLength(1);

    const revoked = await prisma.refreshToken.count({ where: { revokedAt: { not: null } } });
    expect(revoked).toBe(2);
  });

  it("rejects a request with no refresh cookie and issues nothing", async () => {
    const { refreshCookie } = await registerAndLogin();
    const tokensBefore = await prisma.refreshToken.count();

    const withoutCookie = await api().post("/api/auth/refresh");
    const unrelatedCookie = await api()
      .post("/api/auth/refresh")
      .set("Cookie", "session=not-a-refresh-token");

    for (const response of [withoutCookie, unrelatedCookie]) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: { code: expect.any(String), message: expect.any(String) },
      });
      expect(response.body).not.toHaveProperty("accessToken");

      const cookies = response.headers["set-cookie"] as unknown as string[] | undefined;
      expect(cookies).toBeUndefined();
    }

    expect(refreshCookie.length).toBeGreaterThan(0);

    const tokensAfter = await prisma.refreshToken.count();
    expect(tokensAfter).toBe(tokensBefore);
  });
});
