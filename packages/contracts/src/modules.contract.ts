import { initContract } from "@ts-rest/core";
import { z } from "zod";
import {
  ModuleSchema,
  CreateModuleSchema,
  UpdateModuleSchema,
  AddIssueToModuleSchema,
  IssueSchema,
} from "@planr/schemas";

const c = initContract();

export const modulesContract = c.router({
  list: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/modules",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    responses: {
      200: z.array(ModuleSchema),
    },
  },
  create: {
    method: "POST",
    path: "/workspaces/:workspaceSlug/projects/:projectId/modules",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    body: CreateModuleSchema,
    responses: {
      201: ModuleSchema,
    },
  },
  get: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/modules/:moduleId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      moduleId: z.uuid(),
    }),
    responses: {
      200: ModuleSchema,
      404: z.object({ message: z.string() }),
    },
  },
  update: {
    method: "PATCH",
    path: "/workspaces/:workspaceSlug/projects/:projectId/modules/:moduleId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      moduleId: z.uuid(),
    }),
    body: UpdateModuleSchema,
    responses: {
      200: ModuleSchema,
      404: z.object({ message: z.string() }),
    },
  },
  delete: {
    method: "DELETE",
    path: "/workspaces/:workspaceSlug/projects/:projectId/modules/:moduleId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      moduleId: z.uuid(),
    }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
  listIssues: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/modules/:moduleId/issues",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      moduleId: z.uuid(),
    }),
    responses: {
      200: z.array(IssueSchema),
    },
  },
  addIssues: {
    method: "POST",
    path: "/workspaces/:workspaceSlug/projects/:projectId/modules/:moduleId/issues",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      moduleId: z.uuid(),
    }),
    body: AddIssueToModuleSchema,
    responses: {
      201: z.object({ added: z.int() }),
    },
  },
  removeIssue: {
    method: "DELETE",
    path: "/workspaces/:workspaceSlug/projects/:projectId/modules/:moduleId/issues/:issueId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      moduleId: z.uuid(),
      issueId: z.uuid(),
    }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
});
