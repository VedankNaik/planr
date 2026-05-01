import { z } from "zod";

export const SavedViewSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  userId: z.uuid(),
  name: z.string(),
  filters: z.record(z.string(), z.unknown()),
});
export type SavedView = z.infer<typeof SavedViewSchema>;

export const CreateSavedViewSchema = z.object({
  name: z.string().min(1).max(100),
  filters: z.record(z.string(), z.unknown()),
});
export type CreateSavedView = z.infer<typeof CreateSavedViewSchema>;

export const UpdateSavedViewSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  filters: z.record(z.string(), z.unknown()).optional(),
});
export type UpdateSavedView = z.infer<typeof UpdateSavedViewSchema>;
