export const QUEUE_NAMES = {
  WEBHOOK: "webhook",
  EMAIL: "email",
  AI: "ai",
  NOTIFICATIONS: "notifications",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

// ── Job payload types ──────────────────────────────────────────────────────────

export type WebhookJobPayload = {
  endpointId: string;
  url: string;
  secret: string;
  event: string;
  payload: Record<string, unknown>;
};

export type EmailJobPayload = {
  to: string;
  subject?: string;
  template: string;
  data: Record<string, unknown>;
};

export type AiJobPayload = {
  type:
    | "generate-description"
    | "suggest-priority"
    | "breakdown-issue"
    | "project-summary";
  data: Record<string, unknown>;
};

export type NotificationsJobPayload = {
  workspaceId: string;
  mentionedUserIds: string[];
  actorId: string;
  issueId: string;
  commentId: string;
};
