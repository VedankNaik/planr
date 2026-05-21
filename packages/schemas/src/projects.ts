import { z } from "zod";

export const ProjectStatusEnum = z.enum(["active", "archived", "paused"]);
export type ProjectStatus = z.infer<typeof ProjectStatusEnum>;

export const ProjectRoleEnum = z.enum(["owner", "admin", "member", "viewer"]);
export type ProjectRole = z.infer<typeof ProjectRoleEnum>;

export const StateTypeEnum = z.enum([
  "backlog",
  "unstarted",
  "started",
  "completed",
  "cancelled",
]);
export type StateType = z.infer<typeof StateTypeEnum>;

export const ProjectSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string(),
  identifier: z.string(),
  description: z.string().nullable(),
  logoUrl: z.url().nullable(),
  status: ProjectStatusEnum,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Project = z.infer<typeof ProjectSchema>;

export const CreateProjectSchema = z.object({
  name: z.string().min(1, "Project name is required").max(100),
  identifier: z
    .string()
    .min(2, "Identifier must be at least 2 characters")
    .max(10)
    .regex(/^[A-Z0-9]+$/, "Uppercase letters and numbers only"),
  description: z.string().max(2000).optional(),
  logoUrl: z.url().optional(),
});
export type CreateProject = z.infer<typeof CreateProjectSchema>;

export const UpdateProjectSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(2000).nullable().optional(),
  logoUrl: z.url().nullable().optional(),
  status: ProjectStatusEnum.optional(),
});
export type UpdateProject = z.infer<typeof UpdateProjectSchema>;

export const ProjectMemberSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  userId: z.uuid(),
  role: ProjectRoleEnum,
  joinedAt: z.iso.datetime(),
});
export type ProjectMember = z.infer<typeof ProjectMemberSchema>;

export const StateSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  name: z.string(),
  color: z.string(),
  type: StateTypeEnum,
  position: z.number(),
  isDefault: z.boolean(),
});
export type State = z.infer<typeof StateSchema>;

export const CreateStateSchema = z.object({
  name: z.string().min(1).max(50),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  type: StateTypeEnum,
  position: z.int().nonnegative().optional(),
});
export type CreateState = z.infer<typeof CreateStateSchema>;

export const UpdateStateSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  position: z.int().nonnegative().optional(),
});
export type UpdateState = z.infer<typeof UpdateStateSchema>;

export const LabelSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  projectId: z.uuid().nullable(),
  name: z.string(),
  color: z.string(),
});
export type Label = z.infer<typeof LabelSchema>;

export const CreateLabelSchema = z.object({
  name: z.string().min(1).max(50),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  projectId: z.uuid().optional(),
});
export type CreateLabel = z.infer<typeof CreateLabelSchema>;
