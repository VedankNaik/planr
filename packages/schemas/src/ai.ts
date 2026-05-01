import { z } from "zod";
import { IssuePriorityEnum } from "./issues";

export const AiCreateIssueRequestSchema = z.object({
  prompt: z.string().min(1).max(2000),
  projectId: z.uuid(),
});
export type AiCreateIssueRequest = z.infer<typeof AiCreateIssueRequestSchema>;

export const AiCreateIssueResponseSchema = z.object({
  title: z.string(),
  description: z.string(),
  priority: IssuePriorityEnum,
  labelSuggestions: z.array(z.string()),
});
export type AiCreateIssueResponse = z.infer<typeof AiCreateIssueResponseSchema>;

export const AiSummarizeRequestSchema = z.object({
  issueId: z.uuid(),
});
export type AiSummarizeRequest = z.infer<typeof AiSummarizeRequestSchema>;

export const AiSummarizeResponseSchema = z.object({
  summary: z.string(),
  keyPoints: z.array(z.string()),
});
export type AiSummarizeResponse = z.infer<typeof AiSummarizeResponseSchema>;
