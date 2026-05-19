import { Injectable, NotFoundException } from "@nestjs/common";
import {
  db,
  workspaces,
  projects,
  cycles,
  cycleIssues,
  issues,
  states,
  type Cycle,
} from "@planr/db";
import { eq, and, inArray, count, sql } from "drizzle-orm";
import { ActivityService } from "../common/services/activity.service";
import { serializeIssue, type IssueDto } from "../issues/issues.service";
import type { CreateCycle, UpdateCycle } from "@planr/schemas";
import { ActivityVerb } from "@planr/types";

// ── Serialised DTOs ────────────────────────────────────────────────────────────

export type CycleDto = {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  status: "draft" | "active" | "completed";
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  progress: number;
};

function serializeCycle(c: Cycle, progress = 0): CycleDto {
  return {
    id: c.id,
    projectId: c.projectId,
    name: c.name,
    description: c.description ?? null,
    status: c.status,
    startDate: c.startDate ? c.startDate.toISOString() : null,
    endDate: c.endDate ? c.endDate.toISOString() : null,
    createdAt: c.createdAt.toISOString(),
    progress,
  };
}

// ── Service ───────────────────────────────────────────────────────────────────

@Injectable()
export class CyclesService {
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

  private async resolveCycle(
    projectId: string,
    cycleId: string,
  ): Promise<Cycle> {
    const [cycle] = await db
      .select()
      .from(cycles)
      .where(and(eq(cycles.id, cycleId), eq(cycles.projectId, projectId)))
      .limit(1);
    if (!cycle) throw new NotFoundException(`Cycle not found`);
    return cycle;
  }

  /**
   * Compute progress (0-100) for a cycle: % of its issues in a "completed"-type state.
   * Returns 0 if the cycle has no issues.
   */
  private async computeProgress(cycleId: string): Promise<number> {
    const rows = await db
      .select({
        total: count(cycleIssues.issueId),
        completed: count(
          sql`CASE WHEN ${states.type} = 'completed' THEN 1 END`,
        ),
      })
      .from(cycleIssues)
      .leftJoin(issues, eq(cycleIssues.issueId, issues.id))
      .leftJoin(states, eq(issues.stateId, states.id))
      .where(eq(cycleIssues.cycleId, cycleId));

    const row = rows[0];
    if (!row || row.total === 0) return 0;
    return Math.round((row.completed / row.total) * 100);
  }

  // ── List ───────────────────────────────────────────────────────────────────

  async list(workspaceSlug: string, projectId: string): Promise<CycleDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    const rows = await db
      .select()
      .from(cycles)
      .where(eq(cycles.projectId, projectId));

    return Promise.all(
      rows.map(async (c) => {
        const progress = await this.computeProgress(c.id);
        return serializeCycle(c, progress);
      }),
    );
  }

  // ── Create ─────────────────────────────────────────────────────────────────

  async create(
    workspaceSlug: string,
    projectId: string,
    body: CreateCycle,
    userId: string,
  ): Promise<CycleDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    const cycle = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(cycles)
        .values({
          projectId,
          name: body.name,
          description: body.description ?? null,
          startDate: body.startDate ? new Date(body.startDate) : null,
          endDate: body.endDate ? new Date(body.endDate) : null,
        })
        .returning();
      if (!created) throw new Error("Failed to create cycle");

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId,
        actorId: userId,
        verb: ActivityVerb.CYCLE_CREATED,
        objectType: "cycle",
        objectId: created.id,
        newValue: { name: body.name },
      });

      return created;
    });

    return serializeCycle(cycle, 0);
  }

  // ── Get ────────────────────────────────────────────────────────────────────

  async get(
    workspaceSlug: string,
    projectId: string,
    cycleId: string,
  ): Promise<CycleDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    const cycle = await this.resolveCycle(projectId, cycleId);
    const progress = await this.computeProgress(cycleId);
    return serializeCycle(cycle, progress);
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  async update(
    workspaceSlug: string,
    projectId: string,
    cycleId: string,
    body: UpdateCycle,
    userId: string,
  ): Promise<CycleDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    const existing = await this.resolveCycle(projectId, cycleId);

    const patch: Partial<typeof cycles.$inferInsert> = {};
    if (body.name !== undefined) patch.name = body.name;
    if ("description" in body) patch.description = body.description ?? null;
    if ("status" in body && body.status !== undefined)
      patch.status = body.status;
    if ("startDate" in body)
      patch.startDate = body.startDate ? new Date(body.startDate) : null;
    if ("endDate" in body)
      patch.endDate = body.endDate ? new Date(body.endDate) : null;

    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(cycles)
        .set(patch)
        .where(eq(cycles.id, cycleId))
        .returning();
      if (!row) throw new NotFoundException(`Cycle not found`);

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId,
        actorId: userId,
        verb: ActivityVerb.CYCLE_UPDATED,
        objectType: "cycle",
        objectId: cycleId,
        oldValue: { name: existing.name, status: existing.status },
        newValue: patch,
      });

      return row;
    });

    const progress = await this.computeProgress(cycleId);
    return serializeCycle(updated, progress);
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  async delete(
    workspaceSlug: string,
    projectId: string,
    cycleId: string,
    userId: string,
  ): Promise<void> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    await this.resolveCycle(projectId, cycleId);

    await db.transaction(async (tx) => {
      await tx.delete(cycles).where(eq(cycles.id, cycleId));

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId,
        actorId: userId,
        verb: ActivityVerb.CYCLE_DELETED,
        objectType: "cycle",
        objectId: cycleId,
      });
    });
  }

  // ── List Issues ────────────────────────────────────────────────────────────

  async listIssues(
    workspaceSlug: string,
    projectId: string,
    cycleId: string,
  ): Promise<IssueDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    await this.resolveCycle(projectId, cycleId);

    const joined = await db
      .select({ issue: issues })
      .from(cycleIssues)
      .innerJoin(issues, eq(cycleIssues.issueId, issues.id))
      .where(eq(cycleIssues.cycleId, cycleId));

    return joined.map((r) => serializeIssue(r.issue));
  }

  // ── Add Issues ─────────────────────────────────────────────────────────────

  async addIssues(
    workspaceSlug: string,
    projectId: string,
    cycleId: string,
    issueIds: string[],
    userId: string,
  ): Promise<{ added: number }> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    await this.resolveCycle(projectId, cycleId);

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
      .select({ issueId: cycleIssues.issueId })
      .from(cycleIssues)
      .where(
        and(
          eq(cycleIssues.cycleId, cycleId),
          inArray(cycleIssues.issueId, validIds),
        ),
      );
    const existingSet = new Set(existing.map((r) => r.issueId));
    const toAdd = validIds.filter((id) => !existingSet.has(id));

    if (toAdd.length === 0) return { added: 0 };

    await db.transaction(async (tx) => {
      await tx
        .insert(cycleIssues)
        .values(
          toAdd.map((issueId) => ({
            workspaceId: workspace.id,
            cycleId,
            issueId,
          })),
        );

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId,
        actorId: userId,
        verb: ActivityVerb.CYCLE_ISSUE_ADDED,
        objectType: "cycle",
        objectId: cycleId,
        newValue: { issueIds: toAdd },
      });
    });

    return { added: toAdd.length };
  }

  // ── Remove Issue ───────────────────────────────────────────────────────────

  async removeIssue(
    workspaceSlug: string,
    projectId: string,
    cycleId: string,
    issueId: string,
    userId: string,
  ): Promise<void> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    await this.resolveCycle(projectId, cycleId);

    const [link] = await db
      .select()
      .from(cycleIssues)
      .where(
        and(eq(cycleIssues.cycleId, cycleId), eq(cycleIssues.issueId, issueId)),
      )
      .limit(1);
    if (!link) throw new NotFoundException(`Issue not found in cycle`);

    await db.transaction(async (tx) => {
      await tx
        .delete(cycleIssues)
        .where(
          and(
            eq(cycleIssues.cycleId, cycleId),
            eq(cycleIssues.issueId, issueId),
          ),
        );

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId,
        actorId: userId,
        verb: ActivityVerb.CYCLE_ISSUE_REMOVED,
        objectType: "cycle",
        objectId: cycleId,
        oldValue: { issueId },
      });
    });
  }
}
