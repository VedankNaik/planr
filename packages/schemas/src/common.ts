import { z } from "zod";

export const UUIDSchema = z.uuid();

const toInt = (v: unknown) => (typeof v === "string" ? parseInt(v, 10) : v);

export const PaginationSchema = z.object({
  page: z.preprocess(toInt, z.int().positive()).default(1),
  pageSize: z.preprocess(toInt, z.int().positive().max(100)).default(20),
});
export type Pagination = z.infer<typeof PaginationSchema>;

export const DateRangeSchema = z.object({
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
});
export type DateRange = z.infer<typeof DateRangeSchema>;
