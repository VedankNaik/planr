import { initContract } from "@ts-rest/core";
import { z } from "zod";
import {
  WebhookEndpointSchema,
  CreateWebhookEndpointSchema,
  UpdateWebhookEndpointSchema,
  WebhookDeliverySchema,
  PaginationSchema,
} from "@planr/schemas";

const c = initContract();

export const webhooksContract = c.router({
  list: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/webhooks",
    pathParams: z.object({ workspaceSlug: z.string() }),
    responses: {
      200: z.array(WebhookEndpointSchema),
    },
  },
  create: {
    method: "POST",
    path: "/workspaces/:workspaceSlug/webhooks",
    pathParams: z.object({ workspaceSlug: z.string() }),
    body: CreateWebhookEndpointSchema,
    responses: {
      201: WebhookEndpointSchema,
    },
  },
  update: {
    method: "PATCH",
    path: "/workspaces/:workspaceSlug/webhooks/:webhookId",
    pathParams: z.object({ workspaceSlug: z.string(), webhookId: z.uuid() }),
    body: UpdateWebhookEndpointSchema,
    responses: {
      200: WebhookEndpointSchema,
      404: z.object({ message: z.string() }),
    },
  },
  delete: {
    method: "DELETE",
    path: "/workspaces/:workspaceSlug/webhooks/:webhookId",
    pathParams: z.object({ workspaceSlug: z.string(), webhookId: z.uuid() }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
  listDeliveries: {
    method: "GET",
    path: "/workspaces/:workspaceSlug/webhooks/:webhookId/deliveries",
    pathParams: z.object({ workspaceSlug: z.string(), webhookId: z.uuid() }),
    query: PaginationSchema,
    responses: {
      200: z.array(WebhookDeliverySchema),
    },
  },
});
