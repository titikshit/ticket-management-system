/**
 * Helper to create test users and obtain access tokens.
 *
 * The Tester writes the register tests first, calling the API directly
 * via supertest. This helper becomes useful once register works — it lets
 * later tests (events, bookings) quickly get an authenticated user.
 *
 * The coder should update this after the User model and register endpoint exist:
 *
 *   import { app } from "../../src/app.js";
 *   import request from "supertest";
 *
 *   export async function createTestUser(overrides = {}) {
 *     const res = await request(app)
 *       .post("/api/auth/register")
 *       .send({ email, password, name, ...overrides });
 *     return { user: res.body.user, accessToken: res.body.accessToken };
 *   }
 *
 * For now, write tests that call the register endpoint directly.
 */

export {};