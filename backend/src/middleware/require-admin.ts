import type { RequestHandler } from "express";
import { AppError } from "../lib/http-error.js";

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    throw AppError.unauthorized("unauthorized", "Authentication required");
  }

  if (req.user.userRole !== "ADMIN") {
    throw AppError.forbidden("forbidden", "Admin access required");
  }

  next();
};