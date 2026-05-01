import { initContract } from "@ts-rest/core";
import { z } from "zod";
import {
  SavedViewSchema,
  CreateSavedViewSchema,
  UpdateSavedViewSchema,
} from "@planr/schemas";

const c = initContract();

export const savedViewsContract = c.router({
  list: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/views",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    responses: {
      200: z.array(SavedViewSchema),
    },
  },
  create: {
    method: "POST",
    path: "/workspaces/:workspaceSlug/projects/:projectId/views",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    body: CreateSavedViewSchema,
    responses: {
      201: SavedViewSchema,
    },
  },
  update: {
    method: "PATCH",
    path: "/workspaces/:workspaceSlug/projects/:projectId/views/:viewId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      viewId: z.uuid(),
    }),
    body: UpdateSavedViewSchema,
    responses: {
      200: SavedViewSchema,
      404: z.object({ message: z.string() }),
    },
  },
  delete: {
    method: "DELETE",
    path: "/workspaces/:workspaceSlug/projects/:projectId/views/:viewId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      viewId: z.uuid(),
    }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
});
