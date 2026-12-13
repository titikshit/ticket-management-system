import type { Request, Response, NextFunction } from "express";
import { bookSchema } from "./schema.js";
import { bookTickets } from "./service.js";
import { AppError } from "../../lib/http-error.js";
import { isUuid } from "../../lib/uuid.js";

export async function bookTicketsController(req: Request, res: Response, next: NextFunction) {
  try {
    const eventId = req.params.id as string;

    if (!isUuid(eventId)) {
      throw AppError.notFound("event_not_found", "Event not found");
    }

    const parsed = bookSchema.safeParse(req.body);

    if (!parsed.success) {
      const messages = parsed.error.issues.map((issue) => issue.message).join("; ");
      throw AppError.badRequest("validation_error", messages);
    }

    const booking = await bookTickets(eventId, req.user!.userId, parsed.data);
    res.status(201).json(booking);
  } catch (error) {
    next(error);
  }
}
