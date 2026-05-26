// ─── IssueAttachments ──────────────────────────────────────────────────────────
// Upload, list, and delete file attachments for an issue.
//
// Flow: click upload → hidden file input → getPresignedUrl (creates record +
// returns S3 PUT URL) → PUT file directly to storage → attachment live.
// Delete: deleteAttachment removes both record and storage object server-side.

import { useRef, useState } from "react";
import {
  Paperclip,
  Trash2,
  Upload,
  FileText,
  Image,
  FileCode,
  FileArchive,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FileAttachment } from "@planr/schemas";

// ─── Props ─────────────────────────────────────────────────────────────────────

interface IssueAttachmentsProps {
  workspaceSlug: string;
  projectId: string;
  issueId: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FileIcon({
  mimeType,
  className,
}: {
  mimeType: string;
  className?: string;
}) {
  if (mimeType.startsWith("image/")) return <Image className={className} />;
  if (
    mimeType.startsWith("text/") ||
    mimeType.includes("json") ||
    mimeType.includes("xml")
  )
    return <FileCode className={className} />;
  if (
    mimeType.includes("zip") ||
    mimeType.includes("tar") ||
    mimeType.includes("gzip")
  )
    return <FileArchive className={className} />;
  return <FileText className={className} />;
}

// ─── AttachmentRow ─────────────────────────────────────────────────────────────

function AttachmentRow({
  attachment,
  workspaceSlug,
  projectId,
  issueId,
  onDeleted,
}: {
  attachment: FileAttachment;
  workspaceSlug: string;
  projectId: string;
  issueId: string;
  onDeleted: (id: string) => void;
}) {
  const { mutate: deleteAttachment, isPending: deleting } =
    api.issues.deleteAttachment.useMutation();

  const handleDelete = () => {
    deleteAttachment(
      {
        params: {
          workspaceSlug,
          projectId,
          issueId,
          attachmentId: attachment.id,
        },
        body: undefined,
      },
      {
        onSuccess: () => onDeleted(attachment.id),
        onError: () => toast.error("Failed to delete attachment."),
      },
    );
  };

  return (
    <div className="group flex items-center gap-2.5 rounded-md border border-border/60 bg-muted/20 px-2.5 py-2 hover:bg-muted/40 transition-colors">
      <FileIcon
        mimeType={attachment.mimeType}
        className="size-4 shrink-0 text-muted-foreground"
      />
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium truncate text-foreground">
          {attachment.fileName}
        </p>
        <p className="text-[10px] text-muted-foreground">
          {formatBytes(attachment.fileSize)}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        className={cn(
          "size-6 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity",
          "hover:text-destructive hover:bg-destructive/10",
        )}
        onClick={handleDelete}
        disabled={deleting}
        aria-label={`Delete ${attachment.fileName}`}
      >
        {deleting ? (
          <Loader2 className="size-3 animate-spin" />
        ) : (
          <Trash2 className="size-3" />
        )}
      </Button>
    </div>
  );
}

// ─── IssueAttachments ──────────────────────────────────────────────────────────

export function IssueAttachments({
  workspaceSlug,
  projectId,
  issueId,
}: IssueAttachmentsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [attachments, setAttachments] = useState<FileAttachment[] | null>(null);

  // ── Fetch attachments ────────────────────────────────────────────────────────
  const { isLoading } = api.issues.listAttachments.useQuery(
    ["attachments", issueId],
    { params: { workspaceSlug, projectId, issueId } },
    {
      onSuccess: (res) => {
        if (res.status === 200) setAttachments(res.body);
      },
    },
  );

  // ── Upload ───────────────────────────────────────────────────────────────────
  const { mutate: getPresignedUrl } = api.files.getPresignedUrl.useMutation();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Reset input so same file can be re-selected
    e.target.value = "";

    setUploading(true);
    getPresignedUrl(
      {
        params: { workspaceSlug },
        body: {
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type || "application/octet-stream",
          issueId,
        },
      },
      {
        onSuccess: async (res) => {
          if (res.status !== 200) {
            toast.error("Failed to get upload URL.");
            setUploading(false);
            return;
          }
          const { uploadUrl, attachment } = res.body;
          try {
            const putRes = await fetch(uploadUrl, {
              method: "PUT",
              body: file,
              headers: {
                "Content-Type": file.type || "application/octet-stream",
              },
            });
            if (!putRes.ok) throw new Error("Upload failed");
            setAttachments((prev) => [...(prev ?? []), attachment]);
            toast.success(`${file.name} uploaded.`);
          } catch {
            toast.error("Upload failed. Please try again.");
          } finally {
            setUploading(false);
          }
        },
        onError: () => {
          toast.error("Failed to start upload.");
          setUploading(false);
        },
      },
    );
  };

  const handleDeleted = (id: string) => {
    setAttachments((prev) => (prev ?? []).filter((a) => a.id !== id));
  };

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Paperclip className="size-3.5 text-muted-foreground" />
          <h3 className="text-sm font-medium">Attachments</h3>
          {attachments && attachments.length > 0 && (
            <span className="text-xs text-muted-foreground tabular-nums">
              ({attachments.length})
            </span>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          {uploading ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Upload className="size-3.5" />
          )}
          {uploading ? "Uploading…" : "Upload"}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFileChange}
          aria-label="Upload file attachment"
        />
      </div>

      {isLoading && attachments === null ? (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground py-1">
          <Loader2 className="size-3 animate-spin" />
          Loading…
        </div>
      ) : attachments && attachments.length > 0 ? (
        <div className="space-y-1.5">
          {attachments.map((a) => (
            <AttachmentRow
              key={a.id}
              attachment={a}
              workspaceSlug={workspaceSlug}
              projectId={projectId}
              issueId={issueId}
              onDeleted={handleDeleted}
            />
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground py-1">No attachments</p>
      )}
    </div>
  );
}
