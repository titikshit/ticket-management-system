import { z } from "zod/v4";

const optionalDate = z
  .string()
  .min(1)
  .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date")
  .transform((value) => new Date(value));

const optionalPrice = z
  .string()
  .min(1)
  .refine((value) => Number.isFinite(Number(value)), "Invalid price")
  .transform((value) => Number(value));

const MAX_PAGE = 100_000;

export const searchQuerySchema = z.object({
  name: z.string().min(1).optional(),
  venue: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  from: optionalDate.optional(),
  to: optionalDate.optional(),
  minPrice: optionalPrice.optional(),
  maxPrice: optionalPrice.optional(),
  page: z
    .string()
    .regex(/^\d+$/, "Invalid page")
    .transform((value) => Number(value))
    .refine((value) => Number.isSafeInteger(value) && value <= MAX_PAGE, "Page out of range")
    .optional(),
});

export type SearchQuery = z.infer<typeof searchQuerySchema>;

export function hasInvertedRange(query: SearchQuery): boolean {
  if (query.from && query.to && query.from > query.to) return true;

  if (query.minPrice !== undefined && query.maxPrice !== undefined) {
    return query.minPrice > query.maxPrice;
  }

  return false;
}
