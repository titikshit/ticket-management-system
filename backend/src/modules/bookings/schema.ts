import { z } from "zod/v4";

export const bookSchema = z.object({
  tickets: z
    .number("Tickets must be a number")
    .int("Tickets must be a whole number")
    .min(1, "At least 1 ticket"),
});

export type BookInput = z.infer<typeof bookSchema>;

export const addSeatsSchema = z.object({
  seats: z
    .number("Seats must be a number")
    .int("Seats must be a whole number")
    .min(1, "At least 1 seat")
    .max(1_000_000, "At most 1000000 seats per request"),
});

export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
