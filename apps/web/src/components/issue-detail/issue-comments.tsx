// ─── IssueComments ─────────────────────────────────────────────────────────────
// Displays existing comments (synced from TanStack DB) and a new-comment editor.
// Comments support rich text via TipTap with @mentions of workspace members.

import { useState, lazy, Suspense } from "react";
import { formatDistanceToNow } from "date-fns";
import { Pencil, Trash2, X, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
const RichTextEditor = lazy(() =>
  import("./rich-text-editor").then((m) => ({ default: m.RichTextEditor })),
);
import type { CommentRow } from "@/lib/db";
import type { MentionItem } from "./mention-list";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";

// ─── Props ─────────────────────────────────────────────────────────────────────

interface IssueCommentsProps {
  comments: CommentRow[];
  isLoading?: boolean;
  workspaceSlug: string;
  projectId: string;
  issueId: string;
  currentUserId: string;
  mentionItems: MentionItem[];
}

// ─── CommentItem ──────────────────────────────────────────────────────────────

function CommentItem({
  comment,
  isOwn,
  workspaceSlug,
  projectId,
  issueId,
  mentionItems,
  onDeleted,
}: {
  comment: CommentRow;
  isOwn: boolean;
  workspaceSlug: string;
  projectId: string;
  issueId: string;
  mentionItems: MentionItem[];
  onDeleted?: () => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(comment.content);

  const { mutate: updateComment, isPending: updating } =
    api.comments.update.useMutation();
  const { mutate: deleteComment, isPending: deleting } =
    api.comments.delete.useMutation();

  const handleSaveEdit = () => {
    if (!editContent.trim()) return;
    updateComment(
      {
        params: {
          workspaceSlug,
          projectId,
          issueId,
          commentId: comment.id,
        },
        body: { content: editContent },
      },
      {
        onSuccess: () => {
          setIsEditing(false);
          toast.success("Comment updated.");
        },
        onError: () => toast.error("Failed to update comment."),
      },
    );
  };

  const handleDelete = () => {
    deleteComment(
      {
        params: {
          workspaceSlug,
          projectId,
          issueId,
          commentId: comment.id,
        },
        body: undefined,
      },
      {
        onSuccess: () => {
          toast.success("Comment deleted.");
          onDeleted?.();
        },
        onError: () => toast.error("Failed to delete comment."),
      },
    );
  };

  return (
    <div className="group flex gap-3">
      {/* Avatar */}
      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-medium uppercase mt-0.5">
        {comment.user_id.charAt(0)}
      </div>

      <div className="flex-1 min-w-0">
        {/* Header */}
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-medium text-foreground">
            {comment.user_id.slice(0, 8)}…
          </span>
          <span className="text-[10px] text-muted-foreground">
            {formatDistanceToNow(new Date(comment.created_at), {
              addSuffix: true,
            })}
          </span>
          {comment.updated_at !== comment.created_at && (
            <span className="text-[10px] text-muted-foreground">(edited)</span>
          )}

          {/* Actions (own comments only) */}
          {isOwn && !isEditing && (
            <div className="ml-auto flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button
                variant="ghost"
                size="icon"
                className="size-6"
                onClick={() => setIsEditing(true)}
                aria-label="Edit comment"
              >
                <Pencil className="size-3" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-6 text-destructive hover:text-destructive"
                onClick={handleDelete}
                disabled={deleting}
                aria-label="Delete comment"
              >
                <Trash2 className="size-3" />
              </Button>
            </div>
          )}
        </div>

        {/* Content */}
        {isEditing ? (
          <div className="rounded-md border border-border bg-background">
            <div className="p-3">
              <Suspense
                fallback={<Skeleton className="h-20 w-full rounded-md" />}
              >
                <RichTextEditor
                  content={editContent}
                  mentionItems={mentionItems}
                  onChange={setEditContent}
                />
              </Suspense>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-border px-3 py-2">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={() => {
                  setIsEditing(false);
                  setEditContent(comment.content);
                }}
              >
                <X className="size-3 mr-1" />
                Cancel
              </Button>
              <Button
                size="sm"
                className="h-7 text-xs"
                onClick={handleSaveEdit}
                disabled={updating}
              >
                <Check className="size-3 mr-1" />
                Save
              </Button>
            </div>
          </div>
        ) : (
          <div
            className="tiptap-wrapper text-sm"
            dangerouslySetInnerHTML={{ __html: comment.content }}
          />
        )}
      </div>
    </div>
  );
}

// ─── NewCommentEditor ─────────────────────────────────────────────────────────

function NewCommentEditor({
  workspaceSlug,
  projectId,
  issueId,
  mentionItems,
}: {
  workspaceSlug: string;
  projectId: string;
  issueId: string;
  mentionItems: MentionItem[];
}) {
  const [content, setContent] = useState("");
  const [key, setKey] = useState(0); // force remount to clear editor

  const { mutate: createComment, isPending } =
    api.comments.create.useMutation();

  const handleSubmit = () => {
    const stripped = content.replace(/<[^>]+>/g, "").trim();
    if (!stripped) return;

    createComment(
      {
        params: { workspaceSlug, projectId, issueId },
        body: { content },
      },
      {
        onSuccess: () => {
          setContent("");
          setKey((k) => k + 1);
          toast.success("Comment added.");
        },
        onError: () => toast.error("Failed to add comment."),
      },
    );
  };

  return (
    <div className="rounded-md border border-border bg-background focus-within:border-ring/60 transition-colors">
      <div className="p-3 min-h-20">
        <Suspense fallback={<Skeleton className="h-16 w-full rounded-md" />}>
          <RichTextEditor
            key={key}
            content=""
            placeholder="Leave a comment… (@ to mention)"
            mentionItems={mentionItems}
            onChange={setContent}
          />
        </Suspense>
      </div>
      <div
        className={cn(
          "flex items-center justify-end px-3 py-2 border-t border-border",
          "transition-opacity",
        )}
      >
        <Button
          size="sm"
          className="h-7 text-xs"
          onClick={handleSubmit}
          disabled={isPending || !content.replace(/<[^>]+>/g, "").trim()}
        >
          Comment
        </Button>
      </div>
    </div>
  );
}

// ─── IssueComments (main export) ─────────────────────────────────────────────

export function IssueComments({
  comments,
  isLoading,
  workspaceSlug,
  projectId,
  issueId,
  currentUserId,
  mentionItems,
}: IssueCommentsProps) {
  const sorted = [...comments].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );

  return (
    <section className="space-y-4">
      <h3 className="text-sm font-medium text-foreground">Comments</h3>

      {/* Comment list */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="flex gap-3">
              <Skeleton className="size-7 rounded-full shrink-0" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-12 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground py-2">
          No comments yet. Be the first to comment.
        </p>
      ) : (
        <div className="space-y-4">
          {sorted.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              isOwn={comment.user_id === currentUserId}
              workspaceSlug={workspaceSlug}
              projectId={projectId}
              issueId={issueId}
              mentionItems={mentionItems}
            />
          ))}
        </div>
      )}

      {/* New comment */}
      <NewCommentEditor
        workspaceSlug={workspaceSlug}
        projectId={projectId}
        issueId={issueId}
        mentionItems={mentionItems}
      />
    </section>
  );
}
