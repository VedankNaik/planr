import { initContract } from "@ts-rest/core";
import { z } from "zod";
import {
  NotificationSchema,
  MarkNotificationsReadSchema,
  PaginationSchema,
} from "@planr/schemas";

const c = initContract();

export const notificationsContract = c.router({
  list: {
    method: "GET",
    path: "/notifications",
    query: PaginationSchema.extend({
      unreadOnly: z.boolean().optional(),
    }),
    responses: {
      200: z.object({
        items: z.array(NotificationSchema),
        unreadCount: z.int(),
      }),
    },
  },
  markRead: {
    method: "PATCH",
    path: "/notifications/read",
    body: MarkNotificationsReadSchema,
    responses: {
      200: z.object({ updated: z.int() }),
    },
  },
});
