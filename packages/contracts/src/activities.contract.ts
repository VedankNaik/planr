import { initContract } from "@ts-rest/core";
import { z } from "zod";
import { PaginationSchema } from "@planr/schemas";

const c = initContract();

const ActivitySchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  projectId: z.uuid().nullable(),
  issueId: z.uuid().nullable(),
  actorId: z.uuid(),
  verb: z.string(),
  objectType: z.string(),
  objectId: z.string(),
  oldValue: z.record(z.string(), z.unknown()).nullable(),
  newValue: z.record(z.string(), z.unknown()).nullable(),
  createdAt: z.iso.datetime(),
});

export const activitiesContract = c.router({
  listByIssue: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/issues/:issueId/activities",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      issueId: z.uuid(),
    }),
    query: PaginationSchema,
    responses: {
      200: z.array(ActivitySchema),
    },
  },
  listByProject: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/activities",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    query: PaginationSchema,
    responses: {
      200: z.array(ActivitySchema),
    },
  },
});
