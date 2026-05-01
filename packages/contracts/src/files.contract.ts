import { initContract } from "@ts-rest/core";
import { z } from "zod";
import {
  FileAttachmentSchema,
  CreateFileAttachmentSchema,
} from "@planr/schemas";

const c = initContract();

export const filesContract = c.router({
  getPresignedUrl: {
    method: "POST",
    path: "/workspaces/:workspaceSlug/files/presigned-url",
    pathParams: z.object({ workspaceSlug: z.string() }),
    body: CreateFileAttachmentSchema,
    responses: {
      200: z.object({
        uploadUrl: z.url(),
        attachment: FileAttachmentSchema,
      }),
    },
  },
  delete: {
    method: "DELETE",
    path: "/workspaces/:workspaceSlug/files/:fileId",
    pathParams: z.object({ workspaceSlug: z.string(), fileId: z.uuid() }),
    body: z.undefined(),
    responses: {
      204: z.undefined(),
      404: z.object({ message: z.string() }),
    },
  },
});
