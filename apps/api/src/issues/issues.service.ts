import { Injectable, NotFoundException } from "@nestjs/common";
import {
  db,
  workspaces,
  projects,
  issues,
  issueLabels,
  fileAttachments,
  states,
  type Issue,
  type FileAttachment,
} from "@planr/db";
import {
  eq,
  and,
  inArray,
  count,
  gte,
  lte,
  desc,
  sql,
  or,
  isNull,
} from "drizzle-orm";
import { AuditLogService } from "../common/services/audit-log.service";
import { ActivityService } from "../common/services/activity.service";
import type { CreateIssue, UpdateIssue, IssueFilters } from "@planr/schemas";
import { ActivityVerb } from "@planr/types";

// ── Serialised DTOs ────────────────────────────────────────────────────────────
// DB has `sequenceId` (text, e.g. "PLN-42"); IssueSchema expects `sequenceNumber` (int).
// DB has `estimate` (int); IssueSchema expects `estimatePoints` (int).
// `completedAt` is set automatically when issue moves to a state with type "completed",
//   and cleared when it moves away from "completed".

export type IssueDto = {
  id: string;
  workspaceId: string;
  projectId: string;
  sequenceNumber: number;
  title: string;
  description: string | null;
  stateId: string | null;
  priority: "urgent" | "high" | "medium" | "low" | "none";
  assigneeId: string | null;
  createdBy: string;
  parentId: string | null;
  position: number;
  dueDate: string | null;
  completedAt: string | null;
  estimatePoints: number | null;
  createdAt: string;
  updatedAt: string;
};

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

// Extract numeric part from "PLN-42" → 42; fall back to 0 for malformed values.
function parseSequenceNumber(sequenceId: string): number {
  const parts = sequenceId.split("-");
  const n = parseInt(parts[parts.length - 1] ?? "0", 10);
  return isNaN(n) ? 0 : n;
}

export function serializeIssue(i: Issue): IssueDto {
  return {
    id: i.id,
    workspaceId: i.workspaceId,
    projectId: i.projectId,
    sequenceNumber: parseSequenceNumber(i.sequenceId),
    title: i.title,
    description: i.description ?? null,
    stateId: i.stateId ?? null,
    priority: i.priority,
    assigneeId: i.assigneeId ?? null,
    createdBy: i.createdBy,
    parentId: i.parentId ?? null,
    position: i.position,
    dueDate: i.dueDate ? i.dueDate.toISOString() : null,
    completedAt: i.completedAt ? i.completedAt.toISOString() : null,
    estimatePoints: i.estimate ?? null,
    createdAt: i.createdAt.toISOString(),
    updatedAt: i.updatedAt.toISOString(),
  };
}

function serializeAttachment(f: FileAttachment): FileAttachmentDto {
  return {
    id: f.id,
    workspaceId: f.workspaceId,
    issueId: f.issueId ?? null,
    commentId: f.commentId ?? null,
    uploadedBy: f.uploadedBy,
    fileName: f.filename,
    fileSize: f.size,
    mimeType: f.mimeType,
    storageKey: f.storageKey,
    createdAt: f.createdAt.toISOString(),
  };
}

// ── Service ───────────────────────────────────────────────────────────────────

@Injectable()
export class IssuesService {
  constructor(
    private readonly auditLogService: AuditLogService,
    private readonly activityService: ActivityService,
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

  private async resolveProject(
    workspaceId: string,
    projectId: string,
  ): Promise<{ id: string; identifier: string }> {
    const [project] = await db
      .select({ id: projects.id, identifier: projects.identifier })
      .from(projects)
      .where(
        and(eq(projects.id, projectId), eq(projects.workspaceId, workspaceId)),
      )
      .limit(1);
    if (!project) throw new NotFoundException(`Project not found`);
    return project;
  }

  private async resolveStateType(
    stateId: string,
  ): Promise<
    "backlog" | "unstarted" | "started" | "completed" | "cancelled" | null
  > {
    const [state] = await db
      .select({ type: states.type })
      .from(states)
      .where(eq(states.id, stateId))
      .limit(1);
    return state?.type ?? null;
  }

  private async resolveIssue(
    workspaceId: string,
    projectId: string,
    issueId: string,
  ): Promise<Issue> {
    const [issue] = await db
      .select()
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

  private async nextSequenceId(
    tx: typeof db,
    projectId: string,
    identifier: string,
  ): Promise<string> {
    const [result] = await (tx as typeof db)
      .select({
        maxSeq: sql<number>`coalesce(max(cast(split_part(${issues.sequenceId}, '-', 2) as integer)), 0)`,
      })
      .from(issues)
      .where(eq(issues.projectId, projectId));
    const next = (result?.maxSeq ?? 0) + 1;
    return `${identifier}-${next}`;
  }

  // ── List ───────────────────────────────────────────────────────────────────

  async list(
    workspaceSlug: string,
    projectId: string,
    filters: IssueFilters,
  ): Promise<{
    items: IssueDto[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    const {
      page = 1,
      pageSize = 20,
      stateId,
      priority,
      assigneeId,
      labelIds,
      dueDateFrom,
      dueDateTo,
      search,
      parentId,
    } = filters;

    const conditions = [
      eq(issues.workspaceId, workspace.id),
      eq(issues.projectId, projectId),
    ];

    if (stateId) conditions.push(eq(issues.stateId, stateId));
    if (priority) conditions.push(eq(issues.priority, priority));
    if (assigneeId) conditions.push(eq(issues.assigneeId, assigneeId));
    if (dueDateFrom)
      conditions.push(gte(issues.dueDate, new Date(dueDateFrom)));
    if (dueDateTo) conditions.push(lte(issues.dueDate, new Date(dueDateTo)));
    if (parentId === null) {
      conditions.push(isNull(issues.parentId));
    } else if (parentId !== undefined) {
      conditions.push(eq(issues.parentId, parentId));
    }
    if (search) {
      conditions.push(
        or(
          sql`to_tsvector('english', ${issues.title}) @@ plainto_tsquery('english', ${search})`,
          sql`${issues.title} ilike ${"%" + search + "%"}`,
        )!,
      );
    }

    const where = and(...conditions);

    // If filtering by labels, collect matching issue IDs via subquery
    let issueIdFilter: string[] | undefined;
    if (labelIds && labelIds.length > 0) {
      const rows = await db
        .select({ issueId: issueLabels.issueId })
        .from(issueLabels)
        .where(inArray(issueLabels.labelId, labelIds));
      issueIdFilter = rows.map((r) => r.issueId);
      if (issueIdFilter.length === 0) {
        return { items: [], total: 0, page, pageSize };
      }
    }

    const baseCondition =
      issueIdFilter !== undefined
        ? and(where, inArray(issues.id, issueIdFilter))
        : where;

    const offset = (page - 1) * pageSize;

    const [rows, [countRow]] = await Promise.all([
      db
        .select()
        .from(issues)
        .where(baseCondition)
        .orderBy(desc(issues.createdAt))
        .limit(pageSize)
        .offset(offset),
      db.select({ total: count() }).from(issues).where(baseCondition),
    ]);

    return {
      items: rows.map(serializeIssue),
      total: countRow?.total ?? 0,
      page,
      pageSize,
    };
  }

  // ── Create ─────────────────────────────────────────────────────────────────

  async create(
    workspaceSlug: string,
    projectId: string,
    body: CreateIssue,
    actorId: string,
  ): Promise<IssueDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    const project = await this.resolveProject(workspace.id, projectId);

    const initialStateType = await this.resolveStateType(body.stateId);

    const issue = await db.transaction(async (tx) => {
      const sequenceId = await this.nextSequenceId(
        tx as unknown as typeof db,
        project.id,
        project.identifier,
      );

      const [created] = await tx
        .insert(issues)
        .values({
          workspaceId: workspace.id,
          projectId: project.id,
          sequenceId,
          title: body.title,
          description: body.description ?? null,
          stateId: body.stateId,
          priority: body.priority ?? "none",
          assigneeId: body.assigneeId ?? null,
          parentId: body.parentId ?? null,
          dueDate: body.dueDate ? new Date(body.dueDate) : null,
          estimate: body.estimatePoints ?? null,
          completedAt: initialStateType === "completed" ? new Date() : null,
          createdBy: actorId,
        })
        .returning();

      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const i = created!;

      if (body.labelIds && body.labelIds.length > 0) {
        await tx.insert(issueLabels).values(
          body.labelIds.map((labelId) => ({
            workspaceId: workspace.id,
            issueId: i.id,
            labelId,
          })),
        );
      }

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId: project.id,
        issueId: i.id,
        actorId,
        verb: ActivityVerb.ISSUE_CREATED,
        objectType: "issue",
        objectId: i.id,
        newValue: { title: i.title, stateId: i.stateId, priority: i.priority },
      });

      return i;
    });

    return serializeIssue(issue);
  }

  // ── Get ────────────────────────────────────────────────────────────────────

  async get(
    workspaceSlug: string,
    projectId: string,
    issueId: string,
  ): Promise<IssueDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    const issue = await this.resolveIssue(workspace.id, projectId, issueId);
    return serializeIssue(issue);
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  async update(
    workspaceSlug: string,
    projectId: string,
    issueId: string,
    body: UpdateIssue,
    actorId: string,
  ): Promise<IssueDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    const existing = await this.resolveIssue(workspace.id, projectId, issueId);

    // Resolve completedAt change when stateId changes
    let completedAtUpdate: Date | null | undefined;
    if (body.stateId !== undefined && body.stateId !== existing.stateId) {
      const newStateType = await this.resolveStateType(body.stateId);
      completedAtUpdate = newStateType === "completed" ? new Date() : null;
    }

    const issue = await db.transaction(async (tx) => {
      const updateSet: Record<string, unknown> = { updatedAt: new Date() };
      if (body.title !== undefined) updateSet["title"] = body.title;
      if (body.description !== undefined)
        updateSet["description"] = body.description;
      if (body.stateId !== undefined) updateSet["stateId"] = body.stateId;
      if (completedAtUpdate !== undefined)
        updateSet["completedAt"] = completedAtUpdate;
      if (body.priority !== undefined) updateSet["priority"] = body.priority;
      if (body.assigneeId !== undefined)
        updateSet["assigneeId"] = body.assigneeId;
      if (body.parentId !== undefined) updateSet["parentId"] = body.parentId;
      if (body.dueDate !== undefined)
        updateSet["dueDate"] = body.dueDate ? new Date(body.dueDate) : null;
      if (body.estimatePoints !== undefined)
        updateSet["estimate"] = body.estimatePoints;
      if (body.position !== undefined) updateSet["position"] = body.position;

      const [updated] = await tx
        .update(issues)
        .set(updateSet)
        .where(
          and(
            eq(issues.id, issueId),
            eq(issues.projectId, projectId),
            eq(issues.workspaceId, workspace.id),
          ),
        )
        .returning();

      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const i = updated!;

      // Update labels if provided
      if (body.labelIds !== undefined) {
        await tx.delete(issueLabels).where(eq(issueLabels.issueId, issueId));
        if (body.labelIds.length > 0) {
          await tx.insert(issueLabels).values(
            body.labelIds.map((labelId) => ({
              workspaceId: workspace.id,
              issueId,
              labelId,
            })),
          );
        }
      }

      // Emit targeted activity verbs for meaningful field changes
      if (body.stateId !== undefined && body.stateId !== existing.stateId) {
        await this.activityService.record(tx, {
          workspaceId: workspace.id,
          projectId,
          issueId,
          actorId,
          verb: ActivityVerb.ISSUE_STATUS_CHANGED,
          objectType: "issue",
          objectId: issueId,
          oldValue: { stateId: existing.stateId },
          newValue: { stateId: body.stateId },
        });
      }

      if (
        body.assigneeId !== undefined &&
        body.assigneeId !== existing.assigneeId
      ) {
        await this.activityService.record(tx, {
          workspaceId: workspace.id,
          projectId,
          issueId,
          actorId,
          verb: ActivityVerb.ISSUE_ASSIGNED,
          objectType: "issue",
          objectId: issueId,
          oldValue: { assigneeId: existing.assigneeId },
          newValue: { assigneeId: body.assigneeId },
        });
      }

      // Catch-all for other field updates
      const otherFieldsChanged =
        (body.title !== undefined && body.title !== existing.title) ||
        (body.description !== undefined &&
          body.description !== existing.description) ||
        (body.priority !== undefined && body.priority !== existing.priority) ||
        body.dueDate !== undefined ||
        body.estimatePoints !== undefined ||
        body.labelIds !== undefined;

      if (otherFieldsChanged) {
        await this.activityService.record(tx, {
          workspaceId: workspace.id,
          projectId,
          issueId,
          actorId,
          verb: ActivityVerb.ISSUE_UPDATED,
          objectType: "issue",
          objectId: issueId,
          newValue: body as Record<string, unknown>,
        });
      }

      return i;
    });

    return serializeIssue(issue);
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  async delete(
    workspaceSlug: string,
    projectId: string,
    issueId: string,
    actorId: string,
  ): Promise<void> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    const existing = await this.resolveIssue(workspace.id, projectId, issueId);

    await db.transaction(async (tx) => {
      await tx
        .delete(issues)
        .where(
          and(
            eq(issues.id, issueId),
            eq(issues.projectId, projectId),
            eq(issues.workspaceId, workspace.id),
          ),
        );

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId,
        issueId,
        actorId,
        verb: ActivityVerb.ISSUE_DELETED,
        objectType: "issue",
        objectId: issueId,
        oldValue: { title: existing.title, sequenceId: existing.sequenceId },
      });
    });

    await this.auditLogService.log({
      workspaceId: workspace.id,
      actorId,
      action: "issue.deleted",
      resourceType: "issue",
      resourceId: issueId,
      oldData: { title: existing.title, sequenceId: existing.sequenceId },
    });
  }

  // ── Bulk Update ────────────────────────────────────────────────────────────

  async bulkUpdate(
    workspaceSlug: string,
    projectId: string,
    issueIds: string[],
    update: UpdateIssue,
    actorId: string,
  ): Promise<{ updated: number }> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    if (issueIds.length === 0) return { updated: 0 };

    // Resolve completedAt for bulk state change
    let bulkCompletedAt: Date | null | undefined;
    if (update.stateId !== undefined) {
      const newStateType = await this.resolveStateType(update.stateId);
      bulkCompletedAt = newStateType === "completed" ? new Date() : null;
    }

    // Load existing issues for activity delta tracking
    const existingRows = await db
      .select()
      .from(issues)
      .where(
        and(
          inArray(issues.id, issueIds),
          eq(issues.projectId, projectId),
          eq(issues.workspaceId, workspace.id),
        ),
      );

    if (existingRows.length === 0) return { updated: 0 };

    const updateSet: Record<string, unknown> = { updatedAt: new Date() };
    if (update.title !== undefined) updateSet["title"] = update.title;
    if (update.description !== undefined)
      updateSet["description"] = update.description;
    if (update.stateId !== undefined) updateSet["stateId"] = update.stateId;
    if (bulkCompletedAt !== undefined)
      updateSet["completedAt"] = bulkCompletedAt;
    if (update.priority !== undefined) updateSet["priority"] = update.priority;
    if (update.assigneeId !== undefined)
      updateSet["assigneeId"] = update.assigneeId;
    if (update.parentId !== undefined) updateSet["parentId"] = update.parentId;
    if (update.dueDate !== undefined)
      updateSet["dueDate"] = update.dueDate ? new Date(update.dueDate) : null;
    if (update.estimatePoints !== undefined)
      updateSet["estimate"] = update.estimatePoints;

    const validIds = existingRows.map((r) => r.id);

    await db.transaction(async (tx) => {
      await tx
        .update(issues)
        .set(updateSet)
        .where(
          and(
            inArray(issues.id, validIds),
            eq(issues.projectId, projectId),
            eq(issues.workspaceId, workspace.id),
          ),
        );

      // Update labels if provided — replace labels for each issue
      if (update.labelIds !== undefined) {
        await tx
          .delete(issueLabels)
          .where(inArray(issueLabels.issueId, validIds));
        if (update.labelIds.length > 0) {
          const labelRows = validIds.flatMap((issueId) =>
            update.labelIds!.map((labelId) => ({
              workspaceId: workspace.id,
              issueId,
              labelId,
            })),
          );
          await tx.insert(issueLabels).values(labelRows);
        }
      }

      // One activity record per issue
      for (const existing of existingRows) {
        const verb =
          update.stateId !== undefined && update.stateId !== existing.stateId
            ? ActivityVerb.ISSUE_STATUS_CHANGED
            : update.assigneeId !== undefined &&
                update.assigneeId !== existing.assigneeId
              ? ActivityVerb.ISSUE_ASSIGNED
              : ActivityVerb.ISSUE_UPDATED;

        await this.activityService.record(tx, {
          workspaceId: workspace.id,
          projectId,
          issueId: existing.id,
          actorId,
          verb,
          objectType: "issue",
          objectId: existing.id,
          newValue: update as Record<string, unknown>,
        });
      }
    });

    return { updated: validIds.length };
  }

  // ── Attachments ────────────────────────────────────────────────────────────

  async listAttachments(
    workspaceSlug: string,
    projectId: string,
    issueId: string,
  ): Promise<FileAttachmentDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    await this.resolveIssue(workspace.id, projectId, issueId);

    const rows = await db
      .select()
      .from(fileAttachments)
      .where(
        and(
          eq(fileAttachments.issueId, issueId),
          eq(fileAttachments.workspaceId, workspace.id),
        ),
      );

    return rows.map(serializeAttachment);
  }

  async deleteAttachment(
    workspaceSlug: string,
    projectId: string,
    issueId: string,
    attachmentId: string,
  ): Promise<void> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    await this.resolveIssue(workspace.id, projectId, issueId);

    const [existing] = await db
      .select({ id: fileAttachments.id })
      .from(fileAttachments)
      .where(
        and(
          eq(fileAttachments.id, attachmentId),
          eq(fileAttachments.issueId, issueId),
          eq(fileAttachments.workspaceId, workspace.id),
        ),
      )
      .limit(1);

    if (!existing) throw new NotFoundException(`Attachment not found`);

    // NOTE: Only removes DB record; actual storage deletion handled by Task 14 (Files module).
    await db
      .delete(fileAttachments)
      .where(eq(fileAttachments.id, attachmentId));
  }
}
