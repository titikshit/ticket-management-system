import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../../src/lib/password.js";

describe("hashPassword", () => {
  it("produces a different bcrypt hash each time for the same password", async () => {
    const first = await hashPassword("correct-horse-battery");
    const second = await hashPassword("correct-horse-battery");

    expect(first).not.toBe(second);
    expect(first).toMatch(/^\$2[abxy]\$\d{2}\$[./A-Za-z0-9]{53}$/);
    expect(second).toMatch(/^\$2[abxy]\$\d{2}\$[./A-Za-z0-9]{53}$/);
    expect(first).not.toContain("correct-horse-battery");
    expect(second).not.toContain("correct-horse-battery");
  });
});

describe("verifyPassword", () => {
  it("accepts only the password the hash was made from", async () => {
    const hash = await hashPassword("correct-horse-battery");

    await expect(verifyPassword("correct-horse-battery", hash)).resolves.toBe(true);
    await expect(verifyPassword("wrong-horse-battery", hash)).resolves.toBe(false);
    await expect(verifyPassword("Correct-Horse-Battery", hash)).resolves.toBe(false);
    await expect(verifyPassword("correct-horse-battery ", hash)).resolves.toBe(false);
  });

  it("returns false against a hash of another password", async () => {
    const hash = await hashPassword("another-password");

    await expect(verifyPassword("correct-horse-battery", hash)).resolves.toBe(false);
  });

  it("returns false instead of throwing on a malformed hash", async () => {
    await expect(verifyPassword("correct-horse-battery", "not-a-bcrypt-hash")).resolves.toBe(false);
  });
});
