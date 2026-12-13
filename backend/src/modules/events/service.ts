import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/http-error.js";
import type { CreateEventInput, UpdateEventInput } from "./schema.js";
import type { SearchQuery } from "./search-schema.js";

const PAGE_SIZE = 50;

function normaliseCode(code: string): string {
  return code.trim().toUpperCase();
}

function serialise(event: {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  price: Prisma.Decimal;
  capacity: number;
  photoUrl: string | null;
  seatsAvailable: number;
  deletedAt: Date | null;
}) {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt,
    price: Number(event.price),
    capacity: event.capacity,
    photoUrl: event.photoUrl,
    seatsAvailable: event.seatsAvailable,
    deletedAt: event.deletedAt,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function createEvent(input: CreateEventInput) {
  try {
    const event = await prisma.event.create({
      data: {
        code: normaliseCode(input.code),
        name: input.name,
        venue: input.venue,
        category: input.category,
        startsAt: input.startsAt,
        price: input.price,
        capacity: input.capacity,
        seatsAvailable: input.capacity,
      },
    });

    return serialise(event);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw AppError.conflict("code_taken", "An event with this code already exists");
    }
    throw error;
  }
}

async function confirmedTickets(
  client: Prisma.TransactionClient,
  eventId: string,
): Promise<number> {
  const result = await client.booking.aggregate({
    where: { eventId, status: "CONFIRMED" },
    _sum: { tickets: true },
  });

  return result._sum.tickets ?? 0;
}

export async function updateEvent(eventId: string, input: UpdateEventInput) {
  const data: Prisma.EventUpdateInput = {};

  if (input.code !== undefined) data.code = normaliseCode(input.code);
  if (input.name !== undefined) data.name = input.name;
  if (input.venue !== undefined) data.venue = input.venue;
  if (input.category !== undefined) data.category = input.category;
  if (input.startsAt !== undefined) data.startsAt = input.startsAt;
  if (input.price !== undefined) data.price = input.price;

  try {
    return await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM events WHERE id = ${eventId}::uuid AND deleted_at IS NULL FOR UPDATE
      `;

      if (locked.length === 0) {
        throw AppError.notFound("event_not_found", "Event not found");
      }

      if (input.capacity !== undefined) {
        const sold = await confirmedTickets(tx, eventId);
        const available = input.capacity - sold;

        if (available < 0) {
          throw AppError.badRequest(
            "capacity_below_sold",
            `Capacity cannot be below ${sold} sold tickets`,
          );
        }

        data.capacity = input.capacity;
        data.seatsAvailable = available;
      }

      const updated = await tx.event.updateMany({
        where: { id: eventId, deletedAt: null },
        data,
      });

      if (updated.count === 0) {
        throw AppError.notFound("event_not_found", "Event not found");
      }

      const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
      return serialise(event);
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw AppError.conflict("code_taken", "An event with this code already exists");
    }
    throw error;
  }
}

export async function deleteEvent(eventId: string) {
  const result = await prisma.event.updateMany({
    where: { id: eventId, deletedAt: null },
    data: { deletedAt: new Date() },
  });

  if (result.count === 0) {
    throw AppError.notFound("event_not_found", "Event not found");
  }
}

export async function listEvents(page: number, includeDeleted = false) {
  const where: Prisma.EventWhereInput = includeDeleted ? {} : { deletedAt: null, startsAt: { gt: new Date() } };

  const [total, events] = await Promise.all([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      orderBy: includeDeleted
        ? [{ deletedAt: { sort: "asc", nulls: "first" } }, { startsAt: "asc" }]
        : [{ startsAt: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);

  return {
    data: events.map(serialise),
    page,
    limit: PAGE_SIZE,
    total,
  };
}

export async function searchEvents(query: SearchQuery, page: number) {
  const where: Prisma.EventWhereInput = {
    deletedAt: null,
    startsAt: { gt: new Date() },
  };

  if (query.name) where.name = { contains: query.name, mode: "insensitive" };
  if (query.venue) where.venue = { contains: query.venue, mode: "insensitive" };
  if (query.category) where.category = query.category;

  const startsAt: Prisma.DateTimeFilter = { gt: new Date() };
  if (query.from) startsAt.gte = query.from;
  if (query.to) startsAt.lte = query.to;
  where.startsAt = startsAt;

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const price: Prisma.DecimalFilter = {};
    if (query.minPrice !== undefined) price.gte = query.minPrice;
    if (query.maxPrice !== undefined) price.lte = query.maxPrice;
    where.price = price;
  }

  const [total, events] = await Promise.all([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      orderBy: { startsAt: "asc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);

  return { data: events.map(serialise), page, limit: PAGE_SIZE, total };
}
