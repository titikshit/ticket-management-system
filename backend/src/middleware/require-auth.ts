import type { RequestHandler } from "express";
import { verifyToken } from "../lib/jwt.js";
import { AppError } from "../lib/http-error.js";

export interface AuthenticatedRequest {
  userId: string;
  userRole: "USER" | "ADMIN";
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    throw AppError.unauthorized("unauthorized", "Missing or invalid authorization header");
  }

  const token = header.slice(7);

  try {
    const payload = verifyToken(token);
    (req as unknown as Record<string, unknown>).user = { userId: payload.sub, userRole: payload.role };
    next();
  } catch {
    throw AppError.unauthorized("unauthorized", "Invalid or expired token");
  }
};