import type { Request, Response, NextFunction } from "express";
import { createEventSchema, updateEventSchema } from "./schema.js";
import { searchQuerySchema, hasInvertedRange } from "./search-schema.js";
import { createEvent, updateEvent, deleteEvent, listEvents, searchEvents } from "./service.js";
import { AppError } from "../../lib/http-error.js";
import { isUuid } from "../../lib/uuid.js";

function parseOrThrow<T>(schema: { safeParse: (v: unknown) => { success: boolean; data?: T; error?: { issues: { message: string }[] } } }, value: unknown): T {
  const parsed = schema.safeParse(value);

  if (!parsed.success || !parsed.data) {
    const messages = parsed.error?.issues.map((issue) => issue.message).join("; ") ?? "Invalid input";
    throw AppError.badRequest("validation_error", messages);
  }

  return parsed.data;
}

export async function createEventController(req: Request, res: Response, next: NextFunction) {
  try {
    const input = parseOrThrow(createEventSchema, req.body);
    const event = await createEvent(input);
    res.status(201).json(event);
  } catch (error) {
    next(error);
  }
}

function requireUuidParam(value: string): string {
  if (!isUuid(value)) {
    throw AppError.notFound("event_not_found", "Event not found");
  }

  return value;
}

export async function updateEventController(req: Request, res: Response, next: NextFunction) {
  try {
    const eventId = requireUuidParam(req.params.id as string);
    const input = parseOrThrow(updateEventSchema, req.body);
    const event = await updateEvent(eventId, input);
    res.status(200).json(event);
  } catch (error) {
    next(error);
  }
}

export async function deleteEventController(req: Request, res: Response, next: NextFunction) {
  try {
    await deleteEvent(requireUuidParam(req.params.id as string));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function listEventsController(req: Request, res: Response, next: NextFunction) {
  try {
    const rawPage = Number(req.query.page ?? 1);
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    const includeDeleted = req.query.includeDeleted === "true";

    if (includeDeleted && req.user?.userRole !== "ADMIN") {
      throw AppError.forbidden("forbidden", "Admin access required");
    }

    const result = await listEvents(page, includeDeleted);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function searchEventsController(req: Request, res: Response, next: NextFunction) {
  try {
    const query = parseOrThrow(searchQuerySchema, req.query);

    if (hasInvertedRange(query)) {
      throw AppError.badRequest("invalid_range", "Range start must not exceed range end");
    }

    const page = query.page && query.page > 0 ? query.page : 1;
    const result = await searchEvents(query, page);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
