import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { describe, expect, it } from "vitest";
import { signToken, verifyToken } from "../../src/lib/jwt.js";
import { env } from "../../src/config/env.js";

describe("signToken", () => {
  it("returns a three-part JWT signed with HS256", () => {
    const token = signToken({ sub: randomUUID(), role: "USER" });

    expect(typeof token).toBe("string");

    const parts = token.split(".");
    expect(parts).toHaveLength(3);
    for (const part of parts) {
      expect(part.length).toBeGreaterThan(0);
      expect(part).toMatch(/^[A-Za-z0-9_-]+$/);
    }

    const header = JSON.parse(Buffer.from(parts[0]!, "base64url").toString("utf8"));
    expect(header).toMatchObject({ alg: "HS256", typ: "JWT" });
  });
});

describe("verifyToken", () => {
  it("returns the signed payload for a valid token", () => {
    const sub = randomUUID();
    const token = signToken({ sub, role: "USER" });

    const payload = verifyToken(token);

    expect(payload.sub).toBe(sub);
    expect(payload.role).toBe("USER");
    expect(payload.iat).toEqual(expect.any(Number));
    expect(payload.exp).toEqual(expect.any(Number));
    expect(payload.exp!).toBeGreaterThan(payload.iat!);
  });

  it("preserves the ADMIN role", () => {
    const token = signToken({ sub: randomUUID(), role: "ADMIN" });

    expect(verifyToken(token).role).toBe("ADMIN");
  });

  it("rejects an expired token even with a valid signature", () => {
    const expired = jwt.sign({ sub: randomUUID(), role: "USER" }, env.JWT_SECRET, {
      expiresIn: -10,
    });

    expect(() => verifyToken(expired)).toThrow();
  });

  it("rejects a token whose payload was replaced", () => {
    const sub = randomUUID();
    const token = signToken({ sub, role: "USER" });
    const [header, , signature] = token.split(".");

    const forgedPayload = Buffer.from(
      JSON.stringify({ sub, role: "ADMIN", iat: Math.floor(Date.now() / 1000) }),
    ).toString("base64url");
    const forged = `${header}.${forgedPayload}.${signature}`;

    expect(forged).not.toBe(token);
    expect(() => verifyToken(forged)).toThrow();
  });

  it("rejects a token signed with another secret", () => {
    const forged = jwt.sign({ sub: randomUUID(), role: "ADMIN" }, "another-secret", {
      expiresIn: "15m",
    });

    expect(() => verifyToken(forged)).toThrow();
  });
});
