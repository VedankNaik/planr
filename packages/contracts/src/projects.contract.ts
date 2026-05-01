import { initContract } from "@ts-rest/core";
import { z } from "zod";
import {
  ProjectSchema,
  CreateProjectSchema,
  UpdateProjectSchema,
  ProjectMemberSchema,
  StateSchema,
  CreateStateSchema,
  UpdateStateSchema,
  LabelSchema,
  CreateLabelSchema,
} from "@planr/schemas";

const c = initContract();

export const projectsContract = c.router({
  list: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects",
    pathParams: z.object({ workspaceSlug: z.string() }),
    responses: {
      200: z.array(ProjectSchema),
    },
  },
  create: {
    method: "POST",
    path: "/workspaces/:workspaceSlug/projects",
    pathParams: z.object({ workspaceSlug: z.string() }),
    body: CreateProjectSchema,
    responses: {
      201: ProjectSchema,
      409: z.object({ message: z.string() }),
    },
  },
  get: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    responses: {
      200: ProjectSchema,
      404: z.object({ message: z.string() }),
    },
  },
  update: {
    method: "PATCH",
    path: "/workspaces/:workspaceSlug/projects/:projectId",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    body: UpdateProjectSchema,
    responses: {
      200: ProjectSchema,
      404: z.object({ message: z.string() }),
    },
  },
  delete: {
    method: "DELETE",
    path: "/workspaces/:workspaceSlug/projects/:projectId",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
  // States
  listStates: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/states",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    responses: {
      200: z.array(StateSchema),
    },
  },
  createState: {
    method: "POST",
    path: "/workspaces/:workspaceSlug/projects/:projectId/states",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    body: CreateStateSchema,
    responses: {
      201: StateSchema,
    },
  },
  updateState: {
    method: "PATCH",
    path: "/workspaces/:workspaceSlug/projects/:projectId/states/:stateId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      stateId: z.uuid(),
    }),
    body: UpdateStateSchema,
    responses: {
      200: StateSchema,
      404: z.object({ message: z.string() }),
    },
  },
  deleteState: {
    method: "DELETE",
    path: "/workspaces/:workspaceSlug/projects/:projectId/states/:stateId",
    pathParams: z.object({
      workspaceSlug: z.string(),
      projectId: z.uuid(),
      stateId: z.uuid(),
    }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
  // Members
  listMembers: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/projects/:projectId/members",
    pathParams: z.object({ workspaceSlug: z.string(), projectId: z.uuid() }),
    responses: {
      200: z.array(ProjectMemberSchema),
    },
  },
  // Labels
  listLabels: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/labels",
    pathParams: z.object({ workspaceSlug: z.string() }),
    responses: {
      200: z.array(LabelSchema),
    },
  },
  createLabel: {
    method: "POST",
    path: "/workspaces/:workspaceSlug/labels",
    pathParams: z.object({ workspaceSlug: z.string() }),
    body: CreateLabelSchema,
    responses: {
      201: LabelSchema,
    },
  },
  deleteLabel: {
    method: "DELETE",
    path: "/workspaces/:workspaceSlug/labels/:labelId",
    pathParams: z.object({ workspaceSlug: z.string(), labelId: z.uuid() }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
});
