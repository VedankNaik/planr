import { initContract } from "@ts-rest/core";
import { z } from "zod";
import {
  CycleSchema,
  CreateCycleSchema,
  UpdateCycleSchema,
  AddIssueToCycleSchema,
  IssueSchema,
} from "@planr/schemas";

const c = initContract();

export const cyclesContract = c.router({
  list: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/cycles",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    responses: {
      200: z.array(CycleSchema),
    },
  },
  create: {
    method: "POST",
    path: "/workspaces/:workspaceSlug/projects/:projectId/cycles",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    body: CreateCycleSchema,
    responses: {
      201: CycleSchema,
    },
  },
  get: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/cycles/:cycleId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      cycleId: z.uuid(),
    }),
    responses: {
      200: CycleSchema,
      404: z.object({ message: z.string() }),
    },
  },
  update: {
    method: "PATCH",
    path: "/workspaces/:workspaceSlug/projects/:projectId/cycles/:cycleId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      cycleId: z.uuid(),
    }),
    body: UpdateCycleSchema,
    responses: {
      200: CycleSchema,
      404: z.object({ message: z.string() }),
    },
  },
  delete: {
    method: "DELETE",
    path: "/workspaces/:workspaceSlug/projects/:projectId/cycles/:cycleId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      cycleId: z.uuid(),
    }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
  listIssues: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/cycles/:cycleId/issues",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      cycleId: z.uuid(),
    }),
    responses: {
      200: z.array(IssueSchema),
    },
  },
  addIssues: {
    method: "POST",
    path: "/workspaces/:workspaceSlug/projects/:projectId/cycles/:cycleId/issues",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      cycleId: z.uuid(),
    }),
    body: AddIssueToCycleSchema,
    responses: {
      201: z.object({ added: z.int() }),
    },
  },
  removeIssue: {
    method: "DELETE",
    path: "/workspaces/:workspaceSlug/projects/:projectId/cycles/:cycleId/issues/:issueId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      cycleId: z.uuid(),
      issueId: z.uuid(),
    }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
});
