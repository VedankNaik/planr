import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  db,
  workspaces,
  projects,
  savedViews,
  type SavedView,
} from "@planr/db";
import { eq, and } from "drizzle-orm";
import { IssueFiltersSchema } from "@planr/schemas";
import type { CreateSavedView, UpdateSavedView } from "@planr/schemas";

// ── Serialised DTOs ────────────────────────────────────────────────────────────

export type SavedViewDto = {
  id: string;
  projectId: string;
  userId: string;
  name: string;
  filters: Record<string, unknown>;
};

function serializeSavedView(v: SavedView): SavedViewDto {
  return {
    id: v.id,
    projectId: v.projectId,
    userId: v.userId,
    name: v.name,
    filters: v.filters,
  };
}

/**
 * Validate that `filters` conforms to `IssueFiltersSchema` (all fields optional).
 * Throws `BadRequestException` with Zod error details on failure.
 */
function validateFilters(filters: Record<string, unknown>): void {
  const result = IssueFiltersSchema.partial().safeParse(filters);
  if (!result.success) {
    throw new BadRequestException(
      `Invalid filters: ${result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ")}`,
    );
  }
}

// ── Service ───────────────────────────────────────────────────────────────────

@Injectable()
export class SavedViewsService {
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

  private async resolveView(
    projectId: string,
    viewId: string,
  ): Promise<SavedView> {
    const [view] = await db
      .select()
      .from(savedViews)
      .where(
        and(eq(savedViews.id, viewId), eq(savedViews.projectId, projectId)),
      )
      .limit(1);
    if (!view) throw new NotFoundException(`Saved view not found`);
    return view;
  }

  // ── List ───────────────────────────────────────────────────────────────────

  async list(
    workspaceSlug: string,
    projectId: string,
    userId: string,
  ): Promise<SavedViewDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    const rows = await db
      .select()
      .from(savedViews)
      .where(
        and(eq(savedViews.projectId, projectId), eq(savedViews.userId, userId)),
      );

    return rows.map(serializeSavedView);
  }

  // ── Create ─────────────────────────────────────────────────────────────────

  async create(
    workspaceSlug: string,
    projectId: string,
    body: CreateSavedView,
    userId: string,
  ): Promise<SavedViewDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    validateFilters(body.filters);

    const [created] = await db
      .insert(savedViews)
      .values({
        projectId,
        userId,
        name: body.name,
        filters: body.filters,
      })
      .returning();

    if (!created) throw new Error("Failed to create saved view");
    return serializeSavedView(created);
  }

  // ── Update ─────────────────────────────────────────────────────────────────

  async update(
    workspaceSlug: string,
    projectId: string,
    viewId: string,
    body: UpdateSavedView,
    userId: string,
  ): Promise<SavedViewDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    const existing = await this.resolveView(projectId, viewId);

    if (existing.userId !== userId) {
      throw new ForbiddenException("Only the view owner can update it");
    }

    if (body.filters !== undefined) {
      validateFilters(body.filters);
    }

    const patch: Partial<typeof savedViews.$inferInsert> = {};
    if (body.name !== undefined) patch.name = body.name;
    if (body.filters !== undefined) patch.filters = body.filters;

    const [updated] = await db
      .update(savedViews)
      .set(patch)
      .where(eq(savedViews.id, viewId))
      .returning();

    if (!updated) throw new NotFoundException(`Saved view not found`);
    return serializeSavedView(updated);
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  async delete(
    workspaceSlug: string,
    projectId: string,
    viewId: string,
    userId: string,
  ): Promise<void> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);
    const existing = await this.resolveView(projectId, viewId);

    if (existing.userId !== userId) {
      throw new ForbiddenException("Only the view owner can delete it");
    }

    await db.delete(savedViews).where(eq(savedViews.id, viewId));
  }
}
