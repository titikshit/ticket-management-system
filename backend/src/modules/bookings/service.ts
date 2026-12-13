import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/http-error.js";
import type { BookInput } from "./schema.js";

interface BookedRow {
  id: string;
  price: Prisma.Decimal;
}

export async function bookTickets(eventId: string, userId: string, input: BookInput) {
  const { tickets } = input;
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<BookedRow[]>`
      UPDATE events
         SET seats_available = seats_available - ${tickets},
             updated_at = now()
       WHERE id = ${eventId}::uuid
         AND deleted_at IS NULL
         AND starts_at > ${now}
         AND seats_available >= ${tickets}
      RETURNING id, price
    `;

    if (rows.length === 0) {
      const event = await tx.event.findUnique({ where: { id: eventId } });

      if (!event || event.deletedAt) {
        throw AppError.notFound("event_not_found", "Event not found");
      }

      if (event.startsAt <= now) {
        throw AppError.badRequest("event_started", "This event has already started");
      }

      throw AppError.conflict("not_enough_seats", "Not enough seats available");
    }

    const booked = rows[0]!;
    const totalPrice = booked.price.mul(tickets);

    const booking = await tx.booking.create({
      data: {
        userId,
        eventId: booked.id,
        tickets,
        totalPrice,
        status: "CONFIRMED",
      },
    });

    return {
      id: booking.id,
      eventId: booking.eventId,
      tickets: booking.tickets,
      totalPrice: Number(booking.totalPrice),
      status: booking.status,
      bookedAt: booking.bookedAt,
    };
  });
}

export async function listMyBookings(userId: string) {
  const bookings = await prisma.booking.findMany({
    where: { userId },
    orderBy: [{ bookedAt: "desc" }, { id: "desc" }],
    include: { event: true },
  });

  return bookings.map((booking) => ({
    id: booking.id,
    tickets: booking.tickets,
    totalPrice: Number(booking.totalPrice),
    status: booking.status,
    bookedAt: booking.bookedAt,
    cancelledAt: booking.cancelledAt,
    event: {
      id: booking.event.id,
      code: booking.event.code,
      name: booking.event.name,
      venue: booking.event.venue,
      startsAt: booking.event.startsAt,
      photoUrl: booking.event.photoUrl,
    },
  }));
}

export async function cancelBooking(bookingId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.booking.findUnique({ where: { id: bookingId } });

    if (!existing) {
      throw AppError.notFound("booking_not_found", "Booking not found");
    }

    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM events WHERE id = ${existing.eventId}::uuid FOR UPDATE
    `;

    if (locked.length === 0) {
      throw AppError.notFound("event_not_found", "Event not found");
    }

    const current = await tx.booking.findUniqueOrThrow({ where: { id: bookingId } });

    if (current.userId !== userId) {
      throw AppError.forbidden("forbidden", "You can only cancel your own bookings");
    }

    const event = await tx.event.findUniqueOrThrow({ where: { id: current.eventId } });

    if (event.startsAt <= new Date()) {
      throw AppError.badRequest("event_started", "This event has already started");
    }

    const claimed = await tx.booking.updateMany({
      where: { id: bookingId, status: "CONFIRMED" },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });

    if (claimed.count === 0) {
      throw AppError.conflict("already_cancelled", "This booking is already cancelled");
    }

    await tx.event.update({
      where: { id: current.eventId },
      data: { seatsAvailable: { increment: current.tickets } },
    });

    const updated = await tx.booking.findUniqueOrThrow({ where: { id: bookingId } });

    return {
      id: updated.id,
      eventId: updated.eventId,
      tickets: updated.tickets,
      totalPrice: Number(updated.totalPrice),
      status: updated.status,
      bookedAt: updated.bookedAt,
      cancelledAt: updated.cancelledAt,
    };
  });
}

export async function addSeats(eventId: string, seats: number) {
  const rows = await prisma.$queryRaw<
    { id: string; code: string; capacity: number; seatsAvailable: number }[]
  >`
    UPDATE events
       SET capacity = capacity + ${seats},
           seats_available = seats_available + ${seats},
           updated_at = now()
     WHERE id = ${eventId}::uuid
       AND deleted_at IS NULL
       AND capacity + ${seats} <= 100000000
    RETURNING id, code, capacity, seats_available AS "seatsAvailable"
  `;

  if (rows.length === 0) {
    const existing = await prisma.event.findUnique({ where: { id: eventId } });

    if (!existing || existing.deletedAt) {
      throw AppError.notFound("event_not_found", "Event not found");
    }

    throw AppError.badRequest("capacity_overflow", "Capacity limit exceeded");
  }

  return rows[0]!;
}
