import { app } from "../../src/app.js";
import request from "supertest";

export async function createTestUser(
  overrides: Partial<{ email: string; password: string; name: string }> = {},
): Promise<{ user: Record<string, unknown>; accessToken: string; cookie: string[] }> {
  const email = overrides.email ?? `test-${Date.now()}@example.com`;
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