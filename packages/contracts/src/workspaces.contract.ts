import { initContract } from "@ts-rest/core";
import { z } from "zod";
import {
  WorkspaceSchema,
  CreateWorkspaceSchema,
  UpdateWorkspaceSchema,
  WorkspaceMemberSchema,
  InviteMemberSchema,
  UpdateMemberRoleSchema,
} from "@planr/schemas";

const c = initContract();

export const workspacesContract = c.router({
  list: {
    method: "GET",
    path: "/workspaces",
    responses: {
      200: z.array(WorkspaceSchema),
    },
  },
  create: {
    method: "POST",
    path: "/workspaces",
    body: CreateWorkspaceSchema,
    responses: {
      201: WorkspaceSchema,
      409: z.object({ message: z.string() }),
    },
  },
  getBySlug: {
    method: "GET",
    path: "/workspaces/:slug",
    pathParams: z.object({ slug: z.string() }),
    responses: {
      200: WorkspaceSchema,
      404: z.object({ message: z.string() }),
    },
  },
  update: {
    method: "PATCH",
    path: "/workspaces/:slug",
    pathParams: z.object({ slug: z.string() }),
    body: UpdateWorkspaceSchema,
    responses: {
      200: WorkspaceSchema,
      404: z.object({ message: z.string() }),
    },
  },
  delete: {
    method: "DELETE",
    path: "/workspaces/:slug",
    pathParams: z.object({ slug: z.string() }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
  listMembers: {
    method: "GET",
    path: "/workspaces/:slug/members",
    pathParams: z.object({ slug: z.string() }),
    responses: {
      200: z.array(WorkspaceMemberSchema),
    },
  },
  inviteMember: {
    method: "POST",
    path: "/workspaces/:slug/members",
    pathParams: z.object({ slug: z.string() }),
    body: InviteMemberSchema,
    responses: {
      201: WorkspaceMemberSchema,
      404: z.object({ message: z.string() }),
      409: z.object({ message: z.string() }),
    },
  },
  updateMemberRole: {
    method: "PATCH",
    path: "/workspaces/:slug/members/:memberId",
    pathParams: z.object({ slug: z.string(), memberId: z.uuid() }),
    body: UpdateMemberRoleSchema,
    responses: {
      200: WorkspaceMemberSchema,
      404: z.object({ message: z.string() }),
    },
  },
  removeMember: {
    method: "DELETE",
    path: "/workspaces/:slug/members/:memberId",
    pathParams: z.object({ slug: z.string(), memberId: z.uuid() }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
});
