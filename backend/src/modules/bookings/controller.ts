import type { Request, Response, NextFunction } from "express";
import { bookSchema, addSeatsSchema } from "./schema.js";
import { bookTickets, listMyBookings, cancelBooking, addSeats } from "./service.js";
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

export async function listMyBookingsController(req: Request, res: Response, next: NextFunction) {
  try {
    const bookings = await listMyBookings(req.user!.userId);
    res.status(200).json({ data: bookings });
  } catch (error) {
    next(error);
  }
}

export async function cancelBookingController(req: Request, res: Response, next: NextFunction) {
  try {
    const bookingId = req.params.id as string;

    if (!isUuid(bookingId)) {
      throw AppError.notFound("booking_not_found", "Booking not found");
    }

    const booking = await cancelBooking(bookingId, req.user!.userId);
    res.status(200).json(booking);
  } catch (error) {
    next(error);
  }
}

export async function addSeatsController(req: Request, res: Response, next: NextFunction) {
  try {
    const eventId = req.params.id as string;

    if (!isUuid(eventId)) {
      throw AppError.notFound("event_not_found", "Event not found");
    }

    const parsed = addSeatsSchema.safeParse(req.body);

    if (!parsed.success) {
      const messages = parsed.error.issues.map((issue) => issue.message).join("; ");
      throw AppError.badRequest("validation_error", messages);
    }

    const event = await addSeats(eventId, parsed.data.seats);
    res.status(200).json(event);
  } catch (error) {
    next(error);
  }
}
