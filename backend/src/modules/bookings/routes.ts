import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { listMyBookingsController, cancelBookingController } from "./controller.js";

export const bookingsRouter = Router();

bookingsRouter.get("/me", requireAuth, listMyBookingsController);
bookingsRouter.post("/:id/cancel", requireAuth, cancelBookingController);
