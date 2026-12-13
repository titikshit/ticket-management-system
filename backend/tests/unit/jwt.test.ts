import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { signToken, verifyToken } from "../../src/lib/jwt.js";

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
});
