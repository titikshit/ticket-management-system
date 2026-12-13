import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { api } from "../helpers/client.js";
import { createTestUser } from "../helpers/auth.js";
import { prisma } from "../../src/lib/prisma.js";
import { truncateTables } from "../helpers/db.js";

beforeEach(async () => {
  await truncateTables();
});

describe("POST /api/auth/logout", () => {
  it("returns 204, clears the cookie and marks the token used", async () => {
    const { cookie } = await createTestUser({
      email: `ada-${randomUUID()}@example.com`,
    });
    const refreshCookie = cookie.find((value) => /^refresh/i.test(value));
    if (!refreshCookie) throw new Error("expected a refresh cookie");
    const pair = refreshCookie.split(";")[0]?.trim() ?? "";
    expect(pair).toMatch(/^refresh=/);
    const tokensBefore = await prisma.refreshToken.count();

    const response = await api().post("/api/auth/logout").set("Cookie", pair);

    expect(response.status).toBe(204);
    expect(response.text).toBe("");

    const cleared = (response.headers["set-cookie"] as unknown as string[]).find((value) =>
      /^refresh/i.test(value),
    );
    expect(cleared).toBeDefined();
    expect(cleared).toMatch(/^refresh=;/);
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970|Max-Age=0/i);
    expect(cleared).toMatch(/HttpOnly/i);

    const used = await prisma.refreshToken.findMany({ where: { usedAt: { not: null } } });
    expect(used).toHaveLength(1);

    const tokensAfter = await prisma.refreshToken.count();
    expect(tokensAfter).toBe(tokensBefore);

    const reuse = await api().post("/api/auth/refresh").set("Cookie", pair);
    expect(reuse.status).toBe(401);
  });

  it("returns 204 without a cookie and revokes nothing", async () => {
    await createTestUser({ email: `ada-${randomUUID()}@example.com` });
    const tokensBefore = await prisma.refreshToken.count();

    const noCookie = await api().post("/api/auth/logout");
    const unrelatedCookie = await api()
      .post("/api/auth/logout")
      .set("Cookie", "session=not-a-refresh-token");

    for (const response of [noCookie, unrelatedCookie]) {
      expect(response.status).toBe(204);
      expect(response.text).toBe("");
    }

    const tokensAfter = await prisma.refreshToken.count();
    expect(tokensAfter).toBe(tokensBefore);

    const used = await prisma.refreshToken.count({ where: { usedAt: { not: null } } });
    expect(used).toBe(0);
  });
});
