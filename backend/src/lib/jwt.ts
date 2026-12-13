// Stub — coder replaces with real JWT implementation in Phase 1.

import type { JwtPayload } from "../types/auth.js";

export function signToken(_payload: { sub: string; role: "USER" | "ADMIN" }): string {
  throw new Error("Not implemented: signToken");
}

export function verifyToken(_token: string): JwtPayload {
  throw new Error("Not implemented: verifyToken");
}