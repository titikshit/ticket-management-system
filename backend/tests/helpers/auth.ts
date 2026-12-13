import { app } from "../../src/app.js";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { prisma } from "../../src/lib/prisma.js";
import { hashPassword } from "../../src/lib/password.js";
import { signToken } from "../../src/lib/jwt.js";

export async function createTestUser(
  overrides: Partial<{ email: string; password: string; name: string }> = {},
): Promise<{ user: Record<string, unknown>; accessToken: string; cookie: string[] }> {
  const email = overrides.email ?? `test-${randomUUID()}@example.com`;
  const password = overrides.password ?? "password123";

  const res = await request(app)
    .post("/api/auth/register")
    .send({ email, password, name: overrides.name ?? "Test User" });

  if (res.status !== 201) {
    throw new Error(`createTestUser failed: ${res.status} ${JSON.stringify(res.body)}`);
  }

  const cookies = (res.headers["set-cookie"] as unknown) as string[] | undefined;

  return {
    user: res.body.user,
    accessToken: res.body.accessToken,
    cookie: cookies ?? [],
  };
}

export async function createTestAdmin(
  overrides: Partial<{ email: string; name: string }> = {},
): Promise<{ id: string; accessToken: string }> {
  const email = overrides.email ?? `admin-${randomUUID()}@example.com`;

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword("password123"),
      name: overrides.name ?? "Test Admin",
      role: "ADMIN",
    },
  });

  return { id: user.id, accessToken: signToken({ sub: user.id, role: "ADMIN" }) };
}