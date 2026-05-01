import { z } from "zod";

export const NotificationTypeEnum = z.enum([
  "issue_assigned",
  "issue_mentioned",
  "comment_added",
  "issue_status_changed",
  "workspace_invite",
]);
export type NotificationType = z.infer<typeof NotificationTypeEnum>;

export const NotificationSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  recipientId: z.uuid(),
  actorId: z.uuid().nullable(),
  type: NotificationTypeEnum,
  issueId: z.uuid().nullable(),
  message: z.string(),
  readAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type Notification = z.infer<typeof NotificationSchema>;

export const MarkNotificationsReadSchema = z.object({
  notificationIds: z.array(z.uuid()).optional(),
});
export type MarkNotificationsRead = z.infer<typeof MarkNotificationsReadSchema>;
