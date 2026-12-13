import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { bookTicketsController } from "./controller.js";

export const bookingsRouter = Router();

bookingsRouter.post("/:id/book", requireAuth, bookTicketsController);
