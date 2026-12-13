// Stub — coder replaces with real JWT verification in Phase 1.

import type { RequestHandler } from "express";

export const requireAuth: RequestHandler = (_req, _res, next) => {
  next(new Error("Not implemented: requireAuth"));
};