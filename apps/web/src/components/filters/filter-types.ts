import { z } from "zod";

export const FilterSearchSchema = z
  .object({
    stateId: z.string().optional(),
    priority: z.enum(["urgent", "high", "medium", "low", "none"]).optional(),
    assigneeId: z.string().optional(),
    labelIds: z.array(z.string()).optional(),
    dueDateFrom: z.string().optional(),
    dueDateTo: z.string().optional(),
  })
  .catch({});

export type FilterSearch = z.infer<typeof FilterSearchSchema>;
