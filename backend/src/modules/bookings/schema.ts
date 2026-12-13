import { z } from "zod/v4";

export const bookSchema = z.object({
  tickets: z
    .number("Tickets must be a number")
    .int("Tickets must be a whole number")
    .min(1, "At least 1 ticket"),
});

export type BookInput = z.infer<typeof bookSchema>;
