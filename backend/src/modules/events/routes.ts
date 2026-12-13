import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireAdmin } from "../../middleware/require-admin.js";
import { AppError } from "../../lib/http-error.js";

export const eventsRouter = Router();

eventsRouter.get("/", requireAuth, (_req, _res, next) => {
  next(AppError.notImplemented("not_implemented", "Events listing not yet implemented"));
});

eventsRouter.post("/", requireAuth, requireAdmin, (_req, _res, next) => {
  next(AppError.notImplemented("not_implemented", "Event creation not yet implemented"));
});