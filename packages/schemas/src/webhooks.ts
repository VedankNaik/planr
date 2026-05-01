import { z } from "zod";

export const WebhookDeliveryStatusEnum = z.enum([
  "pending",
  "success",
  "failed",
]);
export type WebhookDeliveryStatus = z.infer<typeof WebhookDeliveryStatusEnum>;

export const WebhookEndpointSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  url: z.url(),
  events: z.array(z.string()),
  isActive: z.boolean(),
  createdAt: z.iso.datetime(),
});
export type WebhookEndpoint = z.infer<typeof WebhookEndpointSchema>;

export const CreateWebhookEndpointSchema = z.object({
  url: z.url(),
  events: z.array(z.string()).min(1),
  secret: z.string().min(16),
});
export type CreateWebhookEndpoint = z.infer<typeof CreateWebhookEndpointSchema>;

export const UpdateWebhookEndpointSchema = z.object({
  url: z.url().optional(),
  events: z.array(z.string()).min(1).optional(),
  isActive: z.boolean().optional(),
});
export type UpdateWebhookEndpoint = z.infer<typeof UpdateWebhookEndpointSchema>;

export const WebhookDeliverySchema = z.object({
  id: z.uuid(),
  endpointId: z.uuid(),
  event: z.string(),
  payload: z.record(z.string(), z.unknown()),
  status: WebhookDeliveryStatusEnum,
  responseStatus: z.int().nullable(),
  createdAt: z.iso.datetime(),
});
export type WebhookDelivery = z.infer<typeof WebhookDeliverySchema>;
