import jwt from "jsonwebtoken";
import type { StringValue } from "ms";
import type { JwtPayload } from "../types/auth.js";
import { env } from "../config/env.js";

export function signToken(payload: { sub: string; role: "USER" | "ADMIN" }): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as StringValue,
  });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
}