import { Injectable, NotFoundException } from "@nestjs/common";
import { db, workspaces, projects, issues, activities } from "@planr/db";
import { eq, and, desc } from "drizzle-orm";
import type { Pagination } from "@planr/schemas";

export type ActivityDto = {
  id: string;
  workspaceId: string;
  projectId: string | null;
  issueId: string | null;
  actorId: string;
  verb: string;
  objectType: string;
  objectId: string;
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  createdAt: string;
};

function serializeActivity(a: typeof activities.$inferSelect): ActivityDto {
  return {
    id: a.id,
    workspaceId: a.workspaceId,
    projectId: a.projectId ?? null,
    issueId: a.issueId ?? null,
    actorId: a.actorId,
    verb: a.verb,
    objectType: a.objectType,
    objectId: a.objectId,
    oldValue: a.oldValue ?? null,
    newValue: a.newValue ?? null,
    createdAt: a.createdAt.toISOString(),
  };
}

@Injectable()
export class ActivitiesService {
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
  ): Promise<{ id: string }> {
    const [project] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(
        and(eq(projects.id, projectId), eq(projects.workspaceId, workspaceId)),
      )
      .limit(1);
    if (!project) throw new NotFoundException(`Project not found`);
    return project;
  }

  private async resolveIssue(
    workspaceId: string,
    projectId: string,
    issueId: string,
  ): Promise<{ id: string }> {
    const [issue] = await db
      .select({ id: issues.id })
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

  // ── List by issue ──────────────────────────────────────────────────────────

  async listByIssue(
    workspaceSlug: string,
    projectId: string,
    issueId: string,
    pagination: Pagination,
  ): Promise<ActivityDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    await this.resolveIssue(workspace.id, projectId, issueId);

    const { page = 1, pageSize = 20 } = pagination;
    const offset = (page - 1) * pageSize;

    const rows = await db
      .select()
      .from(activities)
      .where(eq(activities.issueId, issueId))
      .orderBy(desc(activities.createdAt))
      .limit(pageSize)
      .offset(offset);

    return rows.map(serializeActivity);
  }

  // ── List by project ────────────────────────────────────────────────────────

  async listByProject(
    workspaceSlug: string,
    projectId: string,
    pagination: Pagination,
  ): Promise<ActivityDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    const { page = 1, pageSize = 20 } = pagination;
    const offset = (page - 1) * pageSize;

    const rows = await db
      .select()
      .from(activities)
      .where(
        and(
          eq(activities.workspaceId, workspace.id),
          eq(activities.projectId, projectId),
        ),
      )
      .orderBy(desc(activities.createdAt))
      .limit(pageSize)
      .offset(offset);

    return rows.map(serializeActivity);
  }
}
