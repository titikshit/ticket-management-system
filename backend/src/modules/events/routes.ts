import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireAdmin } from "../../middleware/require-admin.js";
import {
  createEventController,
  updateEventController,
  deleteEventController,
  listEventsController,
  searchEventsController,
} from "./controller.js";

export const eventsRouter = Router();

eventsRouter.get("/", requireAuth, listEventsController);
eventsRouter.get("/search", requireAuth, searchEventsController);
eventsRouter.post("/", requireAuth, requireAdmin, createEventController);
eventsRouter.put("/:id", requireAuth, requireAdmin, updateEventController);
eventsRouter.delete("/:id", requireAuth, requireAdmin, deleteEventController);
