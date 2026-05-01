import { initContract } from "@ts-rest/core";
import { z } from "zod";
import {
  IssueSchema,
  CreateIssueSchema,
  UpdateIssueSchema,
  IssueFiltersSchema,
  FileAttachmentSchema,
} from "@planr/schemas";

const c = initContract();

export const issuesContract = c.router({
  list: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/issues",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    query: IssueFiltersSchema,
    responses: {
      200: z.object({
        items: z.array(IssueSchema),
        total: z.int(),
        page: z.int(),
        pageSize: z.int(),
      }),
    },
  },
  create: {
    method: "POST",
    path: "/workspaces/:workspaceSlug/projects/:projectId/issues",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    body: CreateIssueSchema,
    responses: {
      201: IssueSchema,
    },
  },
  get: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/issues/:issueId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      issueId: z.uuid(),
    }),
    responses: {
      200: IssueSchema,
      404: z.object({ message: z.string() }),
    },
  },
  update: {
    method: "PATCH",
    path: "/workspaces/:workspaceSlug/projects/:projectId/issues/:issueId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      issueId: z.uuid(),
    }),
    body: UpdateIssueSchema,
    responses: {
      200: IssueSchema,
      404: z.object({ message: z.string() }),
    },
  },
  delete: {
    method: "DELETE",
    path: "/workspaces/:workspaceSlug/projects/:projectId/issues/:issueId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      issueId: z.uuid(),
    }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
  bulkUpdate: {
    method: "PATCH",
    path: "/workspaces/:workspaceSlug/projects/:projectId/issues/bulk",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    body: z.object({
      issueIds: z.array(z.uuid()),
      update: UpdateIssueSchema,
    }),
    responses: {
      200: z.object({ updated: z.int() }),
    },
  },
  // Attachments
  listAttachments: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/issues/:issueId/attachments",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      issueId: z.uuid(),
    }),
    responses: {
      200: z.array(FileAttachmentSchema),
    },
  },
  deleteAttachment: {
    method: "DELETE",
    path: "/workspaces/:workspaceSlug/projects/:projectId/issues/:issueId/attachments/:attachmentId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      issueId: z.uuid(),
      attachmentId: z.uuid(),
    }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
});
