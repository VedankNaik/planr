import { z } from "zod";

export const CommentSchema = z.object({
  id: z.uuid(),
  issueId: z.uuid(),
  userId: z.uuid(),
  content: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Comment = z.infer<typeof CommentSchema>;

export const CreateCommentSchema = z.object({
  content: z.string().min(1),
});
export type CreateComment = z.infer<typeof CreateCommentSchema>;

export const UpdateCommentSchema = z.object({
  content: z.string().min(1),
});
export type UpdateComment = z.infer<typeof UpdateCommentSchema>;
