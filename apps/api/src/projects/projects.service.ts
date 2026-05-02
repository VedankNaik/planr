import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  db,
  workspaces,
  projects,
  projectMembers,
  states,
  labels,
  type Project,
  type ProjectMember,
  type State,
  type Label,
} from "@planr/db";
import { eq, and, asc } from "drizzle-orm";
import { AuditLogService } from "../common/services/audit-log.service";
import { ActivityService } from "../common/services/activity.service";
import type {
  CreateProject,
  UpdateProject,
  CreateState,
  UpdateState,
  CreateLabel,
} from "@planr/schemas";
import { ActivityVerb } from "@planr/types";

// ── Serialised DTOs ────────────────────────────────────────────────────────────
// DB schema for projects does not yet have `logoUrl` or `updatedAt`.
// DB schema for states does not yet have `isDefault`.
// DB schema for labels does not yet have `projectId`.
// DB schema for projectMembers does not yet have `joinedAt`.
// These are serialised with sensible defaults until schema migrations add them.
// projectRoleEnum in DB is ("owner","admin","member"); Zod schema uses
// ("admin","member","viewer"). "owner" is mapped to "admin" at the boundary.

export type ProjectDto = {
  id: string;
  workspaceId: string;
  name: string;
  identifier: string;
  description: string | null;
  logoUrl: string | null;
  status: "active" | "archived" | "paused";
  createdAt: string;
  updatedAt: string;
};

export type StateDto = {
  id: string;
  projectId: string;
  name: string;
  color: string;
  type: "backlog" | "unstarted" | "started" | "completed" | "cancelled";
  position: number;
  isDefault: boolean;
};

export type ProjectMemberDto = {
  id: string;
  projectId: string;
  userId: string;
  role: "admin" | "member" | "viewer";
  joinedAt: string;
};

export type LabelDto = {
  id: string;
  workspaceId: string;
  projectId: string | null;
  name: string;
  color: string;
};

function serializeProject(p: Project): ProjectDto {
  return {
    id: p.id,
    workspaceId: p.workspaceId,
    name: p.name,
    identifier: p.identifier,
    description: p.description ?? null,
    logoUrl: null, // KNOWN GAP: not in DB schema yet
    status: p.status,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.createdAt.toISOString(), // KNOWN GAP: no updatedAt in DB
  };
}

function serializeState(s: State): StateDto {
  return {
    id: s.id,
    projectId: s.projectId,
    name: s.name,
    color: s.color,
    type: s.type,
    position: s.position,
    isDefault: false, // KNOWN GAP: not in DB schema yet
  };
}

function serializeMember(m: ProjectMember, joinedAt: Date): ProjectMemberDto {
  // KNOWN GAP: DB role enum has "owner" but Zod schema expects "admin"|"member"|"viewer"
  // Map "owner" -> "admin" at the boundary.
  const role =
    m.role === "owner" ? "admin" : (m.role as "admin" | "member" | "viewer");
  return {
    id: m.id,
    projectId: m.projectId,
    userId: m.userId,
    role,
    joinedAt: joinedAt.toISOString(), // KNOWN GAP: no joinedAt in DB schema
  };
}

function serializeLabel(l: Label): LabelDto {
  return {
    id: l.id,
    workspaceId: l.workspaceId,
    projectId: null, // KNOWN GAP: not in DB schema yet
    name: l.name,
    color: l.color,
  };
}

// Default states seeded for every new project
const DEFAULT_STATES: Array<{
  name: string;
  color: string;
  type: "backlog" | "unstarted" | "started" | "completed" | "cancelled";
  position: number;
}> = [
  { name: "Backlog", color: "#95a5a6", type: "backlog", position: 0 },
  { name: "Todo", color: "#3498db", type: "unstarted", position: 1 },
  { name: "In Progress", color: "#f39c12", type: "started", position: 2 },
  { name: "Done", color: "#2ecc71", type: "completed", position: 3 },
  { name: "Cancelled", color: "#e74c3c", type: "cancelled", position: 4 },
];

// ─────────────────────────────────────────────────────────────────────────────

@Injectable()
export class ProjectsService {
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

    if (!workspace) {
      throw new NotFoundException(`Workspace "${slug}" not found`);
    }
    return workspace;
  }

  private async resolveProject(
    workspaceId: string,
    projectId: string,
  ): Promise<Project> {
    const [project] = await db
      .select()
      .from(projects)
      .where(
        and(eq(projects.id, projectId), eq(projects.workspaceId, workspaceId)),
      )
      .limit(1);

    if (!project) {
      throw new NotFoundException(`Project not found`);
    }
    return project;
  }

  // ── Projects ───────────────────────────────────────────────────────────────

  async list(workspaceSlug: string): Promise<ProjectDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);

    const rows = await db
      .select()
      .from(projects)
      .where(eq(projects.workspaceId, workspace.id))
      .orderBy(asc(projects.createdAt));

    return rows.map(serializeProject);
  }

  async create(
    workspaceSlug: string,
    body: CreateProject,
    actorId: string,
  ): Promise<ProjectDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);

    // Identifier must be unique within the workspace
    const [existing] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(
        and(
          eq(projects.workspaceId, workspace.id),
          eq(projects.identifier, body.identifier),
        ),
      )
      .limit(1);

    if (existing) {
      throw new ConflictException(
        `Identifier "${body.identifier}" is already in use in this workspace`,
      );
    }

    const project = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(projects)
        .values({
          workspaceId: workspace.id,
          name: body.name,
          identifier: body.identifier,
          description: body.description ?? null,
        })
        .returning();

      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const p = created!;

      // Seed default states
      await tx.insert(states).values(
        DEFAULT_STATES.map((s) => ({
          projectId: p.id,
          ...s,
        })),
      );

      // Add creator as project member (admin role)
      await tx.insert(projectMembers).values({
        projectId: p.id,
        userId: actorId,
        role: "admin",
      });

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        projectId: p.id,
        actorId,
        verb: ActivityVerb.PROJECT_CREATED,
        objectType: "project",
        objectId: p.id,
      });

      return p;
    });

    return serializeProject(project);
  }

  async get(workspaceSlug: string, projectId: string): Promise<ProjectDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    const project = await this.resolveProject(workspace.id, projectId);
    return serializeProject(project);
  }

  async update(
    workspaceSlug: string,
    projectId: string,
    body: UpdateProject,
  ): Promise<ProjectDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    const [updated] = await db
      .update(projects)
      .set({
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.description !== undefined
          ? { description: body.description }
          : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
      })
      .where(
        and(eq(projects.id, projectId), eq(projects.workspaceId, workspace.id)),
      )
      .returning();

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return serializeProject(updated!);
  }

  async delete(
    workspaceSlug: string,
    projectId: string,
    actorId: string,
  ): Promise<void> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    const project = await this.resolveProject(workspace.id, projectId);

    await db.transaction(async (tx) => {
      await tx.delete(projects).where(eq(projects.id, project.id));
    });

    await this.auditLogService.log({
      workspaceId: workspace.id,
      actorId,
      action: "project.deleted",
      resourceType: "project",
      resourceId: project.id,
      oldData: { name: project.name, identifier: project.identifier },
    });
  }

  // ── States ─────────────────────────────────────────────────────────────────

  async listStates(
    workspaceSlug: string,
    projectId: string,
  ): Promise<StateDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    const rows = await db
      .select()
      .from(states)
      .where(eq(states.projectId, projectId))
      .orderBy(asc(states.position));

    return rows.map(serializeState);
  }

  async createState(
    workspaceSlug: string,
    projectId: string,
    body: CreateState,
  ): Promise<StateDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    // If position not provided, append at end
    let position = body.position;
    if (position === undefined) {
      const existing = await db
        .select({ position: states.position })
        .from(states)
        .where(eq(states.projectId, projectId))
        .orderBy(asc(states.position));

      position =
        existing.length > 0
          ? (existing[existing.length - 1]?.position ?? 0) + 1
          : 0;
    }

    const [created] = await db
      .insert(states)
      .values({
        projectId,
        name: body.name,
        color: body.color,
        type: body.type,
        position,
      })
      .returning();

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return serializeState(created!);
  }

  async updateState(
    workspaceSlug: string,
    projectId: string,
    stateId: string,
    body: UpdateState,
  ): Promise<StateDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    const [existing] = await db
      .select({ id: states.id })
      .from(states)
      .where(and(eq(states.id, stateId), eq(states.projectId, projectId)))
      .limit(1);

    if (!existing) {
      throw new NotFoundException(`State not found`);
    }

    const [updated] = await db
      .update(states)
      .set({
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.color !== undefined ? { color: body.color } : {}),
        ...(body.position !== undefined ? { position: body.position } : {}),
      })
      .where(eq(states.id, stateId))
      .returning();

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return serializeState(updated!);
  }

  async deleteState(
    workspaceSlug: string,
    projectId: string,
    stateId: string,
  ): Promise<void> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    const [existing] = await db
      .select({ id: states.id })
      .from(states)
      .where(and(eq(states.id, stateId), eq(states.projectId, projectId)))
      .limit(1);

    if (!existing) {
      throw new NotFoundException(`State not found`);
    }

    await db.delete(states).where(eq(states.id, stateId));
  }

  // ── Project Members ────────────────────────────────────────────────────────

  async listMembers(
    workspaceSlug: string,
    projectId: string,
  ): Promise<ProjectMemberDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);
    await this.resolveProject(workspace.id, projectId);

    const rows = await db
      .select()
      .from(projectMembers)
      .where(eq(projectMembers.projectId, projectId));

    const now = new Date();
    return rows.map((m) => serializeMember(m, now));
  }

  // ── Labels ─────────────────────────────────────────────────────────────────

  async listLabels(workspaceSlug: string): Promise<LabelDto[]> {
    const workspace = await this.resolveWorkspace(workspaceSlug);

    const rows = await db
      .select()
      .from(labels)
      .where(eq(labels.workspaceId, workspace.id))
      .orderBy(asc(labels.name));

    return rows.map(serializeLabel);
  }

  async createLabel(
    workspaceSlug: string,
    body: CreateLabel,
    actorId: string,
  ): Promise<LabelDto> {
    const workspace = await this.resolveWorkspace(workspaceSlug);

    const [created] = await db
      .insert(labels)
      .values({
        workspaceId: workspace.id,
        name: body.name,
        color: body.color,
      })
      .returning();

    void actorId; // Labels don't emit activity; kept for future use

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return serializeLabel(created!);
  }

  async deleteLabel(
    workspaceSlug: string,
    labelId: string,
    actorId: string,
  ): Promise<void> {
    const workspace = await this.resolveWorkspace(workspaceSlug);

    const [existing] = await db
      .select({ id: labels.id })
      .from(labels)
      .where(and(eq(labels.id, labelId), eq(labels.workspaceId, workspace.id)))
      .limit(1);

    if (!existing) {
      throw new NotFoundException(`Label not found`);
    }

    void actorId;
    await db.delete(labels).where(eq(labels.id, labelId));
  }
}
