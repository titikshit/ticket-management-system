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
