import jwt from "jsonwebtoken";
import type { StringValue } from "ms";
import type { JwtPayload } from "../types/auth.js";
import { env } from "../config/env.js";

export function signToken(payload: { sub: string; role: "USER" | "ADMIN" }): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as StringValue });
}

const ALLOWED_ROLES = new Set(["USER", "ADMIN"]);

export function verifyToken(token: string): JwtPayload {
  const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }) as Record<
    string,
    unknown
  >;

  if (typeof payload.sub !== "string" || !ALLOWED_ROLES.has(payload.role as string)) {
    throw new Error("Invalid token payload");
  }

  return {
    sub: payload.sub,
    role: payload.role as "USER" | "ADMIN",
    iat: typeof payload.iat === "number" ? payload.iat : undefined,
    exp: typeof payload.exp === "number" ? payload.exp : undefined,
  };
}