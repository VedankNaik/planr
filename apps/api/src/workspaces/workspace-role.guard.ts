import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { db, workspaces, workspaceMembers } from "@planr/db";
import { eq, and } from "drizzle-orm";
import type { User } from "@planr/db";

export type WorkspaceRole = "owner" | "admin" | "member";

export const WORKSPACE_ROLES_KEY = "workspaceRoles";

/**
 * Declare which roles are permitted to access a route.
 *
 * Example:
 *   @RequireWorkspaceRole('owner')
 *   @RequireWorkspaceRole('admin', 'owner')
 */
export const RequireWorkspaceRole = (...roles: WorkspaceRole[]) =>
  SetMetadata(WORKSPACE_ROLES_KEY, roles);

/**
 * Guard that reads the `slug` route param, looks up the current user's
 * membership in that workspace, and enforces the roles set by
 * `@RequireWorkspaceRole(...)`.
 *
 * Must run AFTER `AuthGuard` so that `req.user` is already populated.
 */
@Injectable()
export class WorkspaceRoleGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<WorkspaceRole[]>(
      WORKSPACE_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // If no roles are required, allow through
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<Request & { user: User }>();
    const user = request.user;
    const rawSlug = request.params["workspaceSlug"] ?? request.params["slug"];
    const slug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;

    if (!slug) {
      throw new ForbiddenException("Workspace slug not found in route params");
    }

    const [workspace] = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.slug, slug))
      .limit(1);

    if (!workspace) {
      throw new ForbiddenException("Workspace not found");
    }

    const [member] = await db
      .select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspace.id),
          eq(workspaceMembers.userId, user.id),
        ),
      )
      .limit(1);

    if (!member) {
      throw new ForbiddenException("You are not a member of this workspace");
    }

    if (!requiredRoles.includes(member.role as WorkspaceRole)) {
      throw new ForbiddenException(
        "You do not have the required role to perform this action",
      );
    }

    return true;
  }
}
