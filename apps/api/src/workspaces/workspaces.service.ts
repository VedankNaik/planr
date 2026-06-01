import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import {
  db,
  workspaces,
  workspaceMembers,
  users,
  type Workspace,
  type WorkspaceMember,
} from "@planr/db";
import { eq, and } from "drizzle-orm";
import { AuditLogService } from "../common/services/audit-log.service";
import { ActivityService } from "../common/services/activity.service";
import { AuthService } from "../auth/auth.service";
import { AppConfigService } from "../config/app-config.service";
import type { CreateWorkspace, UpdateWorkspace } from "@planr/schemas";
import { ActivityVerb } from "@planr/types";
import { fromNodeHeaders } from "better-auth/node";
import type { IncomingMessage } from "node:http";
import { QUEUE_NAMES, type EmailJobPayload } from "../queue/queue.constants";
import { EMAIL_TEMPLATES } from "../email/templates/index";

// ── Serialised DTOs ───────────────────────────────────────────────────────────
// Drizzle returns Date objects for timestamp columns.
// The ts-rest contract schemas use z.iso.datetime() which infers to `string`.
// We map at the service boundary so the controller can return the correct shape.

export type WorkspaceDto = Omit<Workspace, "createdAt"> & {
  createdAt: string;
};

export type WorkspaceMemberDto = Omit<WorkspaceMember, "joinedAt"> & {
  joinedAt: string;
};

function serializeWorkspace(w: Workspace): WorkspaceDto {
  return { ...w, createdAt: w.createdAt.toISOString() };
}

function serializeMember(m: WorkspaceMember): WorkspaceMemberDto {
  return { ...m, joinedAt: m.joinedAt.toISOString() };
}

// ─────────────────────────────────────────────────────────────────────────────

@Injectable()
export class WorkspacesService {
  constructor(
    @InjectPinoLogger(WorkspacesService.name)
    private readonly logger: PinoLogger,
    private readonly auditLogService: AuditLogService,
    private readonly activityService: ActivityService,
    private readonly authService: AuthService,
    private readonly config: AppConfigService,
    @InjectQueue(QUEUE_NAMES.EMAIL)
    private readonly emailQueue: Queue<EmailJobPayload>,
  ) {}

  async list(userId: string): Promise<WorkspaceDto[]> {
    const rows = await db
      .select({ workspace: workspaces })
      .from(workspaces)
      .innerJoin(
        workspaceMembers,
        eq(workspaceMembers.workspaceId, workspaces.id),
      )
      .where(eq(workspaceMembers.userId, userId));

    return rows.map((r) => serializeWorkspace(r.workspace));
  }

  async create(
    userId: string,
    body: CreateWorkspace,
    req: IncomingMessage,
  ): Promise<WorkspaceDto> {
    // Check for slug conflict first
    const existing = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.slug, body.slug))
      .limit(1);

    if (existing.length > 0) {
      throw new ConflictException("Slug is already taken");
    }

    // Call Better Auth to create the organisation (dual-write pattern)
    const response = await this.authService.auth.api.createOrganization({
      body: { name: body.name, slug: body.slug },
      headers: fromNodeHeaders(req.headers),
    });
    const baOrg = response as { id: string };

    // Insert into our tables using the same UUID from BA
    try {
      const { workspace } = await db.transaction(async (tx) => {
        const [workspace] = await tx
          .insert(workspaces)
          .values({
            id: baOrg.id,
            name: body.name,
            slug: body.slug,
            logoUrl: body.logoUrl ?? null,
            accentColor: body.accentColor ?? null,
          })
          .returning();

        // workspace is guaranteed by the DB insert; non-null assertion is safe
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        const created = workspace!;

        await tx.insert(workspaceMembers).values({
          workspaceId: created.id,
          userId,
          role: "owner",
        });

        await this.activityService.record(tx, {
          workspaceId: created.id,
          actorId: userId,
          verb: ActivityVerb.WORKSPACE_CREATED,
          objectType: "workspace",
          objectId: created.id,
        });

        return { workspace: created };
      });

      return serializeWorkspace(workspace);
    } catch (err) {
      // KNOWN GAP: BA org ${baOrg.id} may be orphaned if DB insert fails.
      // TODO: add compensating delete when BA API supports it.
      throw err;
    }
  }

  async getBySlug(slug: string): Promise<WorkspaceDto> {
    const [workspace] = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.slug, slug))
      .limit(1);

    if (!workspace) {
      throw new NotFoundException(`Workspace with slug "${slug}" not found`);
    }

    return serializeWorkspace(workspace);
  }

  // KNOWN GAP: update() does not sync name/logo changes back to the Better Auth
  // organization record. The BA `organizations` table will diverge from our
  // `workspaces` table for name/logo fields. TODO: call auth.api.updateOrganization
  // when BA exposes a stable server-side update API.
  async update(slug: string, body: UpdateWorkspace): Promise<WorkspaceDto> {
    const existing = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.slug, slug))
      .limit(1);

    if (existing.length === 0) {
      throw new NotFoundException(`Workspace with slug "${slug}" not found`);
    }

    const [updated] = await db
      .update(workspaces)
      .set({
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.logoUrl !== undefined ? { logoUrl: body.logoUrl } : {}),
        ...(body.accentColor !== undefined
          ? { accentColor: body.accentColor }
          : {}),
      })
      .where(eq(workspaces.slug, slug))
      .returning();

    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return serializeWorkspace(updated!);
  }

  async delete(slug: string, actorId: string): Promise<void> {
    const [workspace] = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.slug, slug))
      .limit(1);

    if (!workspace) {
      throw new NotFoundException(`Workspace with slug "${slug}" not found`);
    }

    await db.transaction(async (tx) => {
      await tx.delete(workspaces).where(eq(workspaces.id, workspace.id));
    });

    // Audit log written after transaction commits (eventual consistency)
    await this.auditLogService.log({
      workspaceId: workspace.id,
      actorId,
      action: "workspace.deleted",
      resourceType: "workspace",
      resourceId: workspace.id,
      oldData: { name: workspace.name, slug: workspace.slug },
    });
  }

  async listMembers(slug: string): Promise<WorkspaceMemberDto[]> {
    const [workspace] = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.slug, slug))
      .limit(1);

    if (!workspace) {
      throw new NotFoundException(`Workspace with slug "${slug}" not found`);
    }

    const members = await db
      .select()
      .from(workspaceMembers)
      .where(eq(workspaceMembers.workspaceId, workspace.id));

    return members.map(serializeMember);
  }

  async inviteMember(
    slug: string,
    email: string,
    role: "owner" | "admin" | "member",
    actorId: string,
  ): Promise<WorkspaceMemberDto> {
    const [workspace] = await db
      .select({ id: workspaces.id, name: workspaces.name })
      .from(workspaces)
      .where(eq(workspaces.slug, slug))
      .limit(1);

    if (!workspace) {
      throw new NotFoundException(`Workspace with slug "${slug}" not found`);
    }

    // Look up user by email
    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      // Look up actor name for the invite email
      const [actor] = await db
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, actorId))
        .limit(1);

      const inviterName = actor?.name ?? "A teammate";
      const inviteUrl = `${this.config.frontendUrl}/accept-invite?email=${encodeURIComponent(email)}&workspace=${encodeURIComponent(slug)}`;

      try {
        await this.emailQueue.add("workspace-invite", {
          to: email,
          template: EMAIL_TEMPLATES.WORKSPACE_INVITE,
          data: {
            inviterName,
            workspaceName: workspace.name,
            inviteUrl,
          },
        } satisfies EmailJobPayload);
      } catch (err) {
        this.logger.error(
          { err, email },
          "Failed to queue workspace invite email",
        );
      }

      throw new NotFoundException("No user found with that email");
    }

    // Check if already a member
    const [existingMember] = await db
      .select({ id: workspaceMembers.id })
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspace.id),
          eq(workspaceMembers.userId, user.id),
        ),
      )
      .limit(1);

    if (existingMember) {
      throw new ConflictException("User is already a member of this workspace");
    }

    const newMember = await db.transaction(async (tx) => {
      const [member] = await tx
        .insert(workspaceMembers)
        .values({
          workspaceId: workspace.id,
          userId: user.id,
          role,
        })
        .returning();

      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const created = member!;

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        actorId,
        verb: ActivityVerb.WORKSPACE_MEMBER_INVITED,
        objectType: "workspace_member",
        objectId: created.id,
        metadata: { role },
      });

      return created;
    });

    return serializeMember(newMember);
  }

  async updateMemberRole(
    slug: string,
    memberId: string,
    role: "owner" | "admin" | "member",
    actorId: string,
  ): Promise<WorkspaceMemberDto> {
    const [workspace] = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.slug, slug))
      .limit(1);

    if (!workspace) {
      throw new NotFoundException(`Workspace with slug "${slug}" not found`);
    }

    const [existingMember] = await db
      .select()
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.id, memberId),
          eq(workspaceMembers.workspaceId, workspace.id),
        ),
      )
      .limit(1);

    if (!existingMember) {
      throw new NotFoundException(`Member not found`);
    }

    const updated = await db.transaction(async (tx) => {
      const [member] = await tx
        .update(workspaceMembers)
        .set({ role })
        .where(eq(workspaceMembers.id, memberId))
        .returning();

      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      const result = member!;

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        actorId,
        verb: ActivityVerb.WORKSPACE_MEMBER_ROLE_CHANGED,
        objectType: "workspace_member",
        objectId: memberId,
        oldValue: { role: existingMember.role },
        newValue: { role },
      });

      return result;
    });

    // Audit log written after transaction commits (eventual consistency)
    await this.auditLogService.log({
      workspaceId: workspace.id,
      actorId,
      action: "member.role_changed",
      resourceType: "workspace_member",
      resourceId: memberId,
      oldData: { role: existingMember.role },
      newData: { role },
    });

    return serializeMember(updated);
  }

  async removeMember(
    slug: string,
    memberId: string,
    actorId: string,
  ): Promise<void> {
    const [workspace] = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.slug, slug))
      .limit(1);

    if (!workspace) {
      throw new NotFoundException(`Workspace with slug "${slug}" not found`);
    }

    const [member] = await db
      .select()
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.id, memberId),
          eq(workspaceMembers.workspaceId, workspace.id),
        ),
      )
      .limit(1);

    if (!member) {
      throw new NotFoundException(`Member not found`);
    }

    await db.transaction(async (tx) => {
      await tx
        .delete(workspaceMembers)
        .where(eq(workspaceMembers.id, memberId));

      await this.activityService.record(tx, {
        workspaceId: workspace.id,
        actorId,
        verb: ActivityVerb.WORKSPACE_MEMBER_REMOVED,
        objectType: "workspace_member",
        objectId: memberId,
        metadata: { userId: member.userId, role: member.role },
      });
    });

    // Audit log written after transaction commits (eventual consistency)
    await this.auditLogService.log({
      workspaceId: workspace.id,
      actorId,
      action: "member.removed",
      resourceType: "workspace_member",
      resourceId: memberId,
      oldData: { userId: member.userId, role: member.role },
    });
  }
}
