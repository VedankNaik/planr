import { initContract } from "@ts-rest/core";
import { z } from "zod";
import {
  CommentSchema,
  CreateCommentSchema,
  UpdateCommentSchema,
} from "@planr/schemas";

const c = initContract();

export const commentsContract = c.router({
  list: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/issues/:issueId/comments",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      issueId: z.uuid(),
    }),
    responses: {
      200: z.array(CommentSchema),
    },
  },
  create: {
    method: "POST",
    path: "/workspaces/:workspaceSlug/projects/:projectId/issues/:issueId/comments",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      issueId: z.uuid(),
    }),
    body: CreateCommentSchema,
    responses: {
      201: CommentSchema,
    },
  },
  update: {
    method: "PATCH",
    path: "/workspaces/:workspaceSlug/projects/:projectId/issues/:issueId/comments/:commentId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      issueId: z.uuid(),
      commentId: z.uuid(),
    }),
    body: UpdateCommentSchema,
    responses: {
      200: CommentSchema,
      404: z.object({ message: z.string() }),
    },
  },
  delete: {
    method: "DELETE",
    path: "/workspaces/:workspaceSlug/projects/:projectId/issues/:issueId/comments/:commentId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      issueId: z.uuid(),
      commentId: z.uuid(),
    }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
});
