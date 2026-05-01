import { z } from "zod";

export const ModuleStatusEnum = z.enum([
  "backlog",
  "in_progress",
  "paused",
  "completed",
  "cancelled",
]);
export type ModuleStatus = z.infer<typeof ModuleStatusEnum>;

export const ModuleSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  status: ModuleStatusEnum,
  startDate: z.iso.datetime().nullable(),
  targetDate: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type Module = z.infer<typeof ModuleSchema>;

export const CreateModuleSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  startDate: z.iso.datetime().optional(),
  targetDate: z.iso.datetime().optional(),
});
export type CreateModule = z.infer<typeof CreateModuleSchema>;

export const UpdateModuleSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().nullable().optional(),
  status: ModuleStatusEnum.optional(),
  startDate: z.iso.datetime().nullable().optional(),
  targetDate: z.iso.datetime().nullable().optional(),
});
export type UpdateModule = z.infer<typeof UpdateModuleSchema>;

export const AddIssueToModuleSchema = z.object({
  issueIds: z.array(z.uuid()).min(1),
});
export type AddIssueToModule = z.infer<typeof AddIssueToModuleSchema>;
