import { z } from "zod";
import { PaginationSchema } from "./common";

export const IssuePriorityEnum = z.enum([
  "urgent",
  "high",
  "medium",
  "low",
  "none",
]);
export type IssuePriority = z.infer<typeof IssuePriorityEnum>;

export const IssueSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  projectId: z.uuid(),
  sequenceNumber: z.int(),
  title: z.string(),
  description: z.string().nullable(),
  stateId: z.uuid().nullable(),
  priority: IssuePriorityEnum,
  assigneeId: z.uuid().nullable(),
  createdBy: z.uuid(),
  parentId: z.uuid().nullable(),
  position: z.int(),
  dueDate: z.iso.datetime().nullable(),
  completedAt: z.iso.datetime().nullable(),
  estimatePoints: z.int().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Issue = z.infer<typeof IssueSchema>;

export const CreateIssueSchema = z.object({
  title: z.string().min(1).max(500),
  description: z.string().optional(),
  stateId: z.uuid(),
  priority: IssuePriorityEnum.default("none"),
  assigneeId: z.uuid().optional(),
  parentId: z.uuid().optional(),
  dueDate: z.iso.datetime().optional(),
  estimatePoints: z.int().min(0).optional(),
  labelIds: z.array(z.uuid()).optional(),
});
export type CreateIssue = z.infer<typeof CreateIssueSchema>;

export const UpdateIssueSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  description: z.string().nullable().optional(),
  stateId: z.uuid().optional(),
  priority: IssuePriorityEnum.optional(),
  assigneeId: z.uuid().nullable().optional(),
  parentId: z.uuid().nullable().optional(),
  position: z.int().min(0).optional(),
  dueDate: z.iso.datetime().nullable().optional(),
  estimatePoints: z.int().min(0).nullable().optional(),
  labelIds: z.array(z.uuid()).optional(),
});
export type UpdateIssue = z.infer<typeof UpdateIssueSchema>;

export const IssueFiltersSchema = PaginationSchema.extend({
  stateId: z.uuid().optional(),
  priority: IssuePriorityEnum.optional(),
  assigneeId: z.uuid().optional(),
  labelIds: z.array(z.uuid()).optional(),
  dueDateFrom: z.iso.datetime().optional(),
  dueDateTo: z.iso.datetime().optional(),
  search: z.string().optional(),
  parentId: z.uuid().nullable().optional(),
});
export type IssueFilters = z.infer<typeof IssueFiltersSchema>;
