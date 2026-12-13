import { z } from "zod/v4";

export const createEventSchema = z.object({
  code: z.string().min(1, "Code is required").max(40),
  name: z.string().min(1, "Name is required").max(200),
  venue: z.string().min(1, "Venue is required").max(200),
  category: z.string().min(1, "Category is required").max(60),
  startsAt: z.coerce.date(),
  price: z.coerce.number().positive("Price must be greater than 0"),
  capacity: z.coerce.number().int().min(1, "Capacity must be at least 1").max(100_000_000, "Capacity limit is 100000000"),
});

export const updateEventSchema = z
  .object({
    code: z.string().min(1).max(40).optional(),
    name: z.string().min(1).max(200).optional(),
    venue: z.string().min(1).max(200).optional(),
    category: z.string().min(1).max(60).optional(),
    startsAt: z.coerce.date().optional(),
    price: z.coerce.number().positive("Price must be greater than 0").optional(),
    capacity: z.coerce.number().int().min(1, "Capacity must be at least 1").max(100_000_000, "Capacity limit is 100000000").optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "No fields to update" });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
