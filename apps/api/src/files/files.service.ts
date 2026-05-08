import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { S3Client, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  db,
  workspaces,
  fileAttachments,
  type FileAttachment,
} from "@planr/db";
import { eq, and } from "drizzle-orm";
import { AppConfigService } from "../config/app-config.service";
import type { CreateFileAttachment } from "@planr/schemas";
import { randomUUID } from "crypto";

// ── MIME type allowlist ────────────────────────────────────────────────────────

const ALLOWED_MIME_TYPES = new Set([
  // Images
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/svg+xml",
  // Documents
  "application/pdf",
  "text/plain",
  "text/csv",
  // Office
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  // Archives
  "application/zip",
  // Video
  "video/mp4",
  "video/webm",
  // Audio
  "audio/mpeg",
  "audio/wav",
]);

const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB
const PRESIGNED_URL_EXPIRES_IN = 15 * 60; // 15 minutes

// ── Serialised DTO ─────────────────────────────────────────────────────────────

export type FileAttachmentDto = {
  id: string;
  workspaceId: string;
  issueId: string | null;
  commentId: string | null;
  uploadedBy: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  storageKey: string;
  createdAt: string;
};

function serialize(row: FileAttachment): FileAttachmentDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    issueId: row.issueId ?? null,
    commentId: row.commentId ?? null,
    uploadedBy: row.uploadedBy,
    fileName: row.filename,
    fileSize: row.size,
    mimeType: row.mimeType,
    storageKey: row.storageKey,
    createdAt: row.createdAt.toISOString(),
  };
}

// ── Service ───────────────────────────────────────────────────────────────────

@Injectable()
export class FilesService {
  private readonly s3: S3Client;
  private readonly bucket: string;

  constructor(private readonly config: AppConfigService) {
    const { endpoint, port, accessKey, secretKey, bucket, useSsl } =
      this.config.minio;

    const protocol = useSsl ? "https" : "http";
    this.s3 = new S3Client({
      endpoint: `${protocol}://${endpoint}:${port}`,
      region: "us-east-1",
      credentials: {
        accessKeyId: accessKey,
        secretAccessKey: secretKey,
      },
      forcePathStyle: true, // required for MinIO
    });
    this.bucket = bucket;
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private async resolveWorkspace(slug: string): Promise<{ id: string }> {
    const [workspace] = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.slug, slug))
      .limit(1);
    if (!workspace)
      throw new NotFoundException(`Workspace "${slug}" not found`);
    return workspace;
  }

  private validateInput(body: CreateFileAttachment): void {
    if (!ALLOWED_MIME_TYPES.has(body.mimeType)) {
      throw new BadRequestException(
        `File type "${body.mimeType}" is not allowed`,
      );
    }
    if (body.fileSize > MAX_FILE_SIZE_BYTES) {
      throw new BadRequestException(`File size exceeds the 100 MB limit`);
    }
  }

  // ── Get presigned upload URL ───────────────────────────────────────────────

  async getPresignedUrl(
    workspaceSlug: string,
    body: CreateFileAttachment,
    userId: string,
  ): Promise<{ uploadUrl: string; attachment: FileAttachmentDto }> {
    this.validateInput(body);

    const workspace = await this.resolveWorkspace(workspaceSlug);

    const storageKey = `${workspace.id}/${Date.now()}-${randomUUID()}-${body.fileName}`;

    // Insert attachment record first (marks upload as pending)
    const [row] = await db
      .insert(fileAttachments)
      .values({
        workspaceId: workspace.id,
        issueId: body.issueId ?? null,
        commentId: body.commentId ?? null,
        filename: body.fileName,
        mimeType: body.mimeType,
        size: body.fileSize,
        storageKey,
        uploadedBy: userId,
      })
      .returning();

    if (!row) throw new Error("Failed to create file attachment record");

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: storageKey,
      ContentType: body.mimeType,
      ContentLength: body.fileSize,
    });

    const uploadUrl = await getSignedUrl(this.s3, command, {
      expiresIn: PRESIGNED_URL_EXPIRES_IN,
    });

    return { uploadUrl, attachment: serialize(row) };
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  async delete(
    workspaceSlug: string,
    fileId: string,
    userId: string,
  ): Promise<void> {
    const workspace = await this.resolveWorkspace(workspaceSlug);

    const [row] = await db
      .select()
      .from(fileAttachments)
      .where(
        and(
          eq(fileAttachments.id, fileId),
          eq(fileAttachments.workspaceId, workspace.id),
        ),
      )
      .limit(1);

    if (!row) throw new NotFoundException("File not found");

    if (row.uploadedBy !== userId) {
      throw new ForbiddenException("Only the uploader can delete this file");
    }

    // Remove from object storage
    await this.s3.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: row.storageKey }),
    );

    // Remove from DB
    await db.delete(fileAttachments).where(eq(fileAttachments.id, fileId));
  }
}
