import type { RequestHandler } from "express";
import type { AuthenticatedRequest } from "./require-auth.js";
import { AppError } from "../lib/http-error.js";

export const requireAdmin: RequestHandler = (req, _res, next) => {
  const user = (req as unknown as Record<string, unknown>).user as AuthenticatedRequest | undefined;

  if (!user) {
    throw AppError.unauthorized("unauthorized", "Authentication required");
  }

  if (user.userRole !== "ADMIN") {
    throw AppError.forbidden("forbidden", "Admin access required");
  }

  next();
};