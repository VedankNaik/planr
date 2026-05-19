import { Injectable, NotFoundException } from "@nestjs/common";
import {
  db,
  workspaces,
  projects,
  projectModules,
  moduleIssues,
  issues,
  type ProjectModule,
} from "@planr/db";
import { eq, and, inArray } from "drizzle-orm";
import { ActivityService } from "../common/services/activity.service";
import { serializeIssue, type IssueDto } from "../issues/issues.service";
import type { CreateModule, UpdateModule } from "@planr/schemas";
import { ActivityVerb } from "@planr/types";

// ── Serialised DTOs ────────────────────────────────────────────────────────────

export type ModuleDto = {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  status: "backlog" | "in_progress" | "paused" | "completed" | "cancelled";
  startDate: string | null;
  targetDate: string | null;
  createdAt: string;
};

function serializeModule(m: ProjectModule): ModuleDto {
  return {
    id: m.id,
    projectId: m.projectId,
    name: m.name,
    description: m.description ?? null,
    status: m.status,
    startDate: m.startDate ? m.startDate.toISOString() : null,
    targetDate: m.targetDate ? m.targetDate.toISOString() : null,
    createdAt: m.createdAt.toISOString(),
  };
}

// ── Service ───────────────────────────────────────────────────────────────────

@Injectable()
export class ModulesFeatureService {
  constructor(private readonly activityService: ActivityService) {}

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
  ): Promise<{ id: string; workspaceId: string }> {
    const [project] = await db
      .select({ id: projects.id, workspaceId: projects.workspaceId })
      .from(projects)
      .where(
        and(eq(projects.id, projectId), eq(projects.workspaceId, workspaceId)),
      )
      .limit(1);
    if (!project) throw new NotFoundException(`Project not found`);
    return project;
  }

  private async resolveModule(
    projectId: string,
    moduleId: string,
  ): Promise<ProjectModule> {
    const [mod] = await db
      .select()
      .from(projectModules)
      .where(
        and(
          eq(projectModules.id, moduleId),
          eq(projectModules.projectId, projectId),
        ),
      )
      .limit(1);
    if (!mod) throw new NotFoundException(`Module not found`);
    return mod;
  }

  // ── List ───────────────────────────────────────────────────────────────────

  async list(workspaceSlug: string, projectId: string): Promise<ModuleDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    const rows = await db
      .select()
      .from(projectModules)
      .where(eq(projectModules.projectId, projectId));

    return rows.map(serializeModule);
  }

  // ── Create ─────────────────────────────────────────────────────────────────

  async create(
    workspaceSlug: string,
    projectId: string,
    body: CreateModule,
    userId: string,
  ): Promise<ModuleDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    const mod = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(projectModules)
        .values({
          projectId,
          name: body.name,
          description: body.description ?? null,
          startDate: body.startDate ? new Date(body.startDate) : null,
          targetDate: body.targetDate ? new Date(body.targetDate) : null,
        })
        .returning();
      if (!created) throw new Error("Failed to create module");

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId,
        actorId: userId,
        verb: ActivityVerb.MODULE_CREATED,
        objectType: "module",
        objectId: created.id,
        newValue: { name: body.name },
      });

      return created;
    });

    return serializeModule(mod);
  }

  // ── Get ────────────────────────────────────────────────────────────────────

  async get(
    workspaceSlug: string,
    projectId: string,
    moduleId: string,
  ): Promise<ModuleDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    const mod = await this.resolveModule(projectId, moduleId);
    return serializeModule(mod);
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  async update(
    workspaceSlug: string,
    projectId: string,
    moduleId: string,
    body: UpdateModule,
    userId: string,
  ): Promise<ModuleDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    const existing = await this.resolveModule(projectId, moduleId);

    const patch: Partial<typeof projectModules.$inferInsert> = {};
    if (body.name !== undefined) patch.name = body.name;
    if ("description" in body) patch.description = body.description ?? null;
    if ("status" in body && body.status !== undefined)
      patch.status = body.status;
    if ("startDate" in body)
      patch.startDate = body.startDate ? new Date(body.startDate) : null;
    if ("targetDate" in body)
      patch.targetDate = body.targetDate ? new Date(body.targetDate) : null;

    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(projectModules)
        .set(patch)
        .where(eq(projectModules.id, moduleId))
        .returning();
      if (!row) throw new NotFoundException(`Module not found`);

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId,
        actorId: userId,
        verb: ActivityVerb.MODULE_UPDATED,
        objectType: "module",
        objectId: moduleId,
        oldValue: { name: existing.name, status: existing.status },
        newValue: patch,
      });

      return row;
    });

    return serializeModule(updated);
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  async delete(
    workspaceSlug: string,
    projectId: string,
    moduleId: string,
    userId: string,
  ): Promise<void> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    await this.resolveModule(projectId, moduleId);

    await db.transaction(async (tx) => {
      await tx.delete(projectModules).where(eq(projectModules.id, moduleId));

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId,
        actorId: userId,
        verb: ActivityVerb.MODULE_DELETED,
        objectType: "module",
        objectId: moduleId,
      });
    });
  }

  // ── List Issues ────────────────────────────────────────────────────────────

  async listIssues(
    workspaceSlug: string,
    projectId: string,
    moduleId: string,
  ): Promise<IssueDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    await this.resolveModule(projectId, moduleId);

    const joined = await db
      .select({ issue: issues })
      .from(moduleIssues)
      .innerJoin(issues, eq(moduleIssues.issueId, issues.id))
      .where(eq(moduleIssues.moduleId, moduleId));

    return joined.map((r) => serializeIssue(r.issue));
  }

  // ── Add Issues ─────────────────────────────────────────────────────────────

  async addIssues(
    workspaceSlug: string,
    projectId: string,
    moduleId: string,
    issueIds: string[],
    userId: string,
  ): Promise<{ added: number }> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    await this.resolveModule(projectId, moduleId);

    // Validate all issues exist within this project
    const existingIssues = await db
      .select({ id: issues.id })
      .from(issues)
      .where(
        and(eq(issues.projectId, projectId), inArray(issues.id, issueIds)),
      );

    const validIds = existingIssues.map((i) => i.id);
    if (validIds.length === 0) return { added: 0 };

    // Filter out already-linked issues to avoid PK conflicts
    const existing = await db
      .select({ issueId: moduleIssues.issueId })
      .from(moduleIssues)
      .where(
        and(
          eq(moduleIssues.moduleId, moduleId),
          inArray(moduleIssues.issueId, validIds),
        ),
      );
    const existingSet = new Set(existing.map((r) => r.issueId));
    const toAdd = validIds.filter((id) => !existingSet.has(id));

    if (toAdd.length === 0) return { added: 0 };

    await db.transaction(async (tx) => {
      await tx
        .insert(moduleIssues)
        .values(
          toAdd.map((issueId) => ({
            workspaceId: workspace.id,
            moduleId,
            issueId,
          })),
        );

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId,
        actorId: userId,
        verb: ActivityVerb.MODULE_ISSUE_ADDED,
        objectType: "module",
        objectId: moduleId,
        newValue: { issueIds: toAdd },
      });
    });

    return { added: toAdd.length };
  }

  // ── Remove Issue ───────────────────────────────────────────────────────────

  async removeIssue(
    workspaceSlug: string,
    projectId: string,
    moduleId: string,
    issueId: string,
    userId: string,
  ): Promise<void> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    await this.resolveModule(projectId, moduleId);

    const [link] = await db
      .select()
      .from(moduleIssues)
      .where(
        and(
          eq(moduleIssues.moduleId, moduleId),
          eq(moduleIssues.issueId, issueId),
        ),
      )
      .limit(1);
    if (!link) throw new NotFoundException(`Issue not found in module`);

    await db.transaction(async (tx) => {
      await tx
        .delete(moduleIssues)
        .where(
          and(
            eq(moduleIssues.moduleId, moduleId),
            eq(moduleIssues.issueId, issueId),
          ),
        );

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId,
        actorId: userId,
        verb: ActivityVerb.MODULE_ISSUE_REMOVED,
        objectType: "module",
        objectId: moduleId,
        oldValue: { issueId },
      });
    });
  }
}
