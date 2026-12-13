import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";

export const eventsRouter = Router();

eventsRouter.get("/", requireAuth, (_req, res) => {
  res.json({ data: [], page: 1, limit: 50, total: 0 });
});