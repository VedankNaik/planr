import { z } from "zod";

export const CycleStatusEnum = z.enum(["draft", "active", "completed"]);
export type CycleStatus = z.infer<typeof CycleStatusEnum>;

export const CycleSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  status: CycleStatusEnum,
  startDate: z.iso.datetime().nullable(),
  endDate: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  progress: z.number().int().min(0).max(100),
});
export type Cycle = z.infer<typeof CycleSchema>;

export const CreateCycleSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  startDate: z.iso.datetime().optional(),
  endDate: z.iso.datetime().optional(),
});
export type CreateCycle = z.infer<typeof CreateCycleSchema>;

export const UpdateCycleSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().nullable().optional(),
  status: CycleStatusEnum.optional(),
  startDate: z.iso.datetime().nullable().optional(),
  endDate: z.iso.datetime().nullable().optional(),
});
export type UpdateCycle = z.infer<typeof UpdateCycleSchema>;

export const AddIssueToCycleSchema = z.object({
  issueIds: z.array(z.uuid()).min(1),
});
export type AddIssueToCycle = z.infer<typeof AddIssueToCycleSchema>;
