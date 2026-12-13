import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireAdmin } from "../../middleware/require-admin.js";

export const eventsRouter = Router();

eventsRouter.get("/", requireAuth, (_req, res) => {
  res.json({ data: [], page: 1, limit: 50, total: 0 });
});

eventsRouter.post("/", requireAuth, requireAdmin, (_req, res) => {
  res.status(201).json({ id: "placeholder", code: "EVT001" });
});