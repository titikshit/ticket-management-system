// Stub — coder replaces with real role check in Phase 1.

import type { RequestHandler } from "express";

export const requireAdmin: RequestHandler = (_req, _res, next) => {
  next(new Error("Not implemented: requireAdmin"));
};