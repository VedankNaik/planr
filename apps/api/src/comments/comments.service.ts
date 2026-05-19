import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import {
  QUEUE_NAMES,
  type NotificationsJobPayload,
} from "../queue/queue.constants";
import {
  db,
  workspaces,
  issues,
  comments,
  workspaceMembers,
  type Comment,
} from "@planr/db";
import { eq, and, asc } from "drizzle-orm";
import { ActivityService } from "../common/services/activity.service";
import { ActivityVerb } from "@planr/types";
import type { CreateComment, UpdateComment } from "@planr/schemas";

export type CommentDto = {
  id: string;
  issueId: string;
  userId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
};

function serializeComment(c: Comment): CommentDto {
  return {
    id: c.id,
    issueId: c.issueId,
    userId: c.userId,
    content: c.content,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

/**
 * Parse @mention user IDs from TipTap-generated HTML.
 * Expected format: <mention data-user-id="<uuid>">@Name</mention>
 * Returns deduplicated list of user IDs.
 */
function parseMentionedUserIds(html: string): string[] {
  const pattern = /data-user-id="([^"]+)"/g;
  const ids = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    if (match[1]) ids.add(match[1]);
  }
  return Array.from(ids);
}

@Injectable()
export class CommentsService {
  constructor(
    private readonly activityService: ActivityService,
    @InjectQueue(QUEUE_NAMES.NOTIFICATIONS)
    private readonly notificationsQueue: Queue<NotificationsJobPayload>,
  ) {}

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

  private async resolveIssue(
    workspaceId: string,
    projectId: string,
    issueId: string,
  ): Promise<{ id: string; workspaceId: string; projectId: string }> {
    const [issue] = await db
      .select({
        id: issues.id,
        workspaceId: issues.workspaceId,
        projectId: issues.projectId,
      })
      .from(issues)
      .where(
        and(
          eq(issues.id, issueId),
          eq(issues.projectId, projectId),
          eq(issues.workspaceId, workspaceId),
        ),
      )
      .limit(1);
    if (!issue) throw new NotFoundException(`Issue not found`);
    return issue;
  }

  private async resolveComment(
    issueId: string,
    commentId: string,
  ): Promise<Comment> {
    const [comment] = await db
      .select()
      .from(comments)
      .where(and(eq(comments.id, commentId), eq(comments.issueId, issueId)))
      .limit(1);
    if (!comment) throw new NotFoundException(`Comment not found`);
    return comment;
  }

  // ── List ───────────────────────────────────────────────────────────────────

  async list(
    workspaceSlug: string,
    projectId: string,
    issueId: string,
  ): Promise<CommentDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveIssue(workspace.id, projectId, issueId);

    const rows = await db
      .select()
      .from(comments)
      .where(eq(comments.issueId, issueId))
      .orderBy(asc(comments.createdAt));

    return rows.map(serializeComment);
  }

  // ── Create ─────────────────────────────────────────────────────────────────

  async create(
    workspaceSlug: string,
    projectId: string,
    issueId: string,
    body: CreateComment,
    userId: string,
  ): Promise<CommentDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    const issue = await this.resolveIssue(workspace.id, projectId, issueId);

    const comment = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(comments)
        .values({
          workspaceId: workspace.id,
          issueId,
          userId,
          content: body.content,
        })
        .returning();
      if (!created) throw new Error("Failed to create comment");

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId: issue.projectId,
        issueId,
        actorId: userId,
        verb: ActivityVerb.COMMENT_CREATED,
        objectType: "comment",
        objectId: created.id,
        newValue: { content: body.content },
      });

      return created;
    });

    // Parse @mentions and enqueue notification fan-out jobs
    const mentionedUserIds = parseMentionedUserIds(body.content);
    if (mentionedUserIds.length > 0) {
      await this.notificationsQueue.add("mention", {
        workspaceId: workspace.id,
        mentionedUserIds,
        actorId: userId,
        issueId,
        commentId: comment.id,
      });
    }

    return serializeComment(comment);
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  async update(
    workspaceSlug: string,
    projectId: string,
    issueId: string,
    commentId: string,
    body: UpdateComment,
    userId: string,
  ): Promise<CommentDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveIssue(workspace.id, projectId, issueId);
    const existing = await this.resolveComment(issueId, commentId);

    if (existing.userId !== userId) {
      throw new ForbiddenException("Only the comment author can edit it");
    }

    const [updated] = await db
      .update(comments)
      .set({ content: body.content, updatedAt: new Date() })
      .where(eq(comments.id, commentId))
      .returning();
    if (!updated) throw new NotFoundException(`Comment not found`);

    return serializeComment(updated);
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  async delete(
    workspaceSlug: string,
    projectId: string,
    issueId: string,
    commentId: string,
    userId: string,
  ): Promise<void> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveIssue(workspace.id, projectId, issueId);
    const existing = await this.resolveComment(issueId, commentId);

    const [member] = await db
      .select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspace.id),
          eq(workspaceMembers.userId, userId),
        ),
      )
      .limit(1);

    const role = member?.role ?? "member";
    const canDelete =
      existing.userId === userId || role === "admin" || role === "owner";
    if (!canDelete) {
      throw new ForbiddenException(
        "Only the comment author or workspace admins can delete comments",
      );
    }

    await db.transaction(async (tx) => {
      await tx.delete(comments).where(eq(comments.id, commentId));

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId,
        issueId,
        actorId: userId,
        verb: ActivityVerb.COMMENT_DELETED,
        objectType: "comment",
        objectId: commentId,
      });
    });
  }
}
