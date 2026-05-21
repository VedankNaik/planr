import { z } from "zod";

export const WorkspacePlanEnum = z.enum(["free", "pro", "enterprise"]);
export type WorkspacePlan = z.infer<typeof WorkspacePlanEnum>;

export const WorkspaceRoleEnum = z.enum(["owner", "admin", "member"]);
export type WorkspaceRole = z.infer<typeof WorkspaceRoleEnum>;

export const WorkspaceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  logoUrl: z.url().nullable(),
  accentColor: z.string().nullable(),
  plan: WorkspacePlanEnum,
  createdAt: z.iso.datetime(),
});
export type Workspace = z.infer<typeof WorkspaceSchema>;

export const CreateWorkspaceSchema = z.object({
  name: z.string().min(1, "Workspace name is required").max(100),
  slug: z
    .string()
    .min(3, "Slug must be at least 3 characters")
    .max(48)
    .regex(/^[a-z0-9-]+$/, "Only lowercase letters, numbers, and hyphens"),
  logoUrl: z.url().optional(),
  accentColor: z.string().optional(),
});
export type CreateWorkspace = z.infer<typeof CreateWorkspaceSchema>;

export const UpdateWorkspaceSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  logoUrl: z.url().nullable().optional(),
  accentColor: z.string().nullable().optional(),
});
export type UpdateWorkspace = z.infer<typeof UpdateWorkspaceSchema>;

export const WorkspaceMemberSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  userId: z.uuid(),
  role: WorkspaceRoleEnum,
  joinedAt: z.iso.datetime(),
});
export type WorkspaceMember = z.infer<typeof WorkspaceMemberSchema>;

export const InviteMemberSchema = z.object({
  email: z.email(),
  role: WorkspaceRoleEnum.default("member"),
});
export type InviteMember = z.infer<typeof InviteMemberSchema>;

// Form-input schema for the invite email field — allows empty string so the
// field can be left blank until the user is ready to add or send.
export const InviteEmailInputSchema = z.object({
  email: InviteMemberSchema.shape.email.or(z.literal("")),
});

export const UpdateMemberRoleSchema = z.object({
  role: WorkspaceRoleEnum,
});
export type UpdateMemberRole = z.infer<typeof UpdateMemberRoleSchema>;
