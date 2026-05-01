import { initContract } from "@ts-rest/core";
import { z } from "zod";
import {
  AiCreateIssueRequestSchema,
  AiCreateIssueResponseSchema,
  AiSummarizeRequestSchema,
  AiSummarizeResponseSchema,
} from "@planr/schemas";

const c = initContract();

export const aiContract = c.router({
  generateIssue: {
    method: "POST",
    path: "/ai/generate-issue",
    body: AiCreateIssueRequestSchema,
    responses: {
      200: AiCreateIssueResponseSchema,
    },
  },
  summarizeIssue: {
    method: "POST",
    path: "/ai/summarize",
    body: AiSummarizeRequestSchema,
    responses: {
      200: AiSummarizeResponseSchema,
    },
  },
  suggestPriority: {
    method: "POST",
    path: "/ai/suggest-priority",
    body: z.object({
      title: z.string(),
      description: z.string().optional(),
    }),
    responses: {
      200: z.object({
        priority: z.enum(["urgent", "high", "medium", "low", "none"]),
        reasoning: z.string(),
      }),
    },
  },
  breakdownIssue: {
    method: "POST",
    path: "/ai/breakdown",
    body: z.object({ issueId: z.uuid() }),
    responses: {
      200: z.object({
        subTasks: z.array(
          z.object({ title: z.string(), description: z.string() }),
        ),
      }),
    },
  },
});
