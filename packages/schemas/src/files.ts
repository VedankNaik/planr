import { z } from "zod";

export const FileAttachmentSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  issueId: z.uuid().nullable(),
  commentId: z.uuid().nullable(),
  uploadedBy: z.uuid(),
  fileName: z.string(),
  fileSize: z.int(),
  mimeType: z.string(),
  storageKey: z.string(),
  createdAt: z.iso.datetime(),
});
export type FileAttachment = z.infer<typeof FileAttachmentSchema>;

export const CreateFileAttachmentSchema = z.object({
  fileName: z.string().min(1),
  fileSize: z.int().positive(),
  mimeType: z.string(),
  issueId: z.uuid().optional(),
  commentId: z.uuid().optional(),
});
export type CreateFileAttachment = z.infer<typeof CreateFileAttachmentSchema>;
