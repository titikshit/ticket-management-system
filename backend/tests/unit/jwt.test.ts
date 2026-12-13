import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { signToken } from "../../src/lib/jwt.js";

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
