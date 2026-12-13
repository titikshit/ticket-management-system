import { describe, expect, it } from "vitest";
import { hashPassword } from "../../src/lib/password.js";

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
