import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { db, workspaceMembers, projects } from "@planr/db";
import { eq, and } from "drizzle-orm";
import { AppConfigService } from "../config/app-config.service";
import type { Response } from "express";

// ─── Learning: Electric auth proxy pattern ────────────────────────────────────
//
// Electric has no concept of users or permissions. Every shape request is
// routed through this proxy, which:
//
//   1. Validates the caller's session (enforced by AuthGuard on the controller)
//   2. Verifies workspace / project membership via Drizzle queries
//   3. Injects server-controlled `where` clauses — the client cannot supply
//      or override these parameters
//   4. Pipes the Electric HTTP/SSE response (including long-poll and streaming
//      SSE via `live_sse=true`) back to the caller without buffering
//
// Pattern source: .agents/skills/electricsql/references/auth-and-security.md
//                 .agents/skills/local-first/references/multi-tenant.md

@Injectable()
export class SyncService {
  constructor(
    private readonly config: AppConfigService,
    @InjectPinoLogger(SyncService.name)
    private readonly logger: PinoLogger,
  ) {}

  // ── Membership checks ─────────────────────────────────────────────────────

  /** Throws ForbiddenException if `userId` is not a member of `workspaceId`. */
  async assertWorkspaceMember(
    userId: string,
    workspaceId: string,
  ): Promise<void> {
    const member = await db.query.workspaceMembers.findFirst({
      where: and(
        eq(workspaceMembers.userId, userId),
        eq(workspaceMembers.workspaceId, workspaceId),
      ),
    });
    if (!member) {
      throw new ForbiddenException("Not a member of this workspace");
    }
  }

  /**
   * Verifies the user can access a project (workspace membership check) and
   * returns the project's `workspaceId` for downstream use.
   */
  async assertProjectAccess(
    userId: string,
    projectId: string,
  ): Promise<{ workspaceId: string }> {
    const project = await db.query.projects.findFirst({
      where: eq(projects.id, projectId),
    });
    if (!project) {
      throw new NotFoundException("Project not found");
    }
    await this.assertWorkspaceMember(userId, project.workspaceId);
    return { workspaceId: project.workspaceId };
  }

  // ── Electric proxy ────────────────────────────────────────────────────────

  /**
   * Proxies a request to the Electric `/v1/shape` endpoint, injecting
   * server-controlled parameters and forwarding pagination params from the
   * client query string.
   *
   * Streams the response body to `res` without buffering so SSE connections
   * (`live=true&live_sse=true`) work correctly.
   */
  async proxyShape(
    res: Response,
    table: string,
    serverParams: Record<string, string>,
    clientQuery: Record<string, string>,
  ): Promise<void> {
    const url = new URL(`${this.config.electricUrl}/v1/shape`);

    url.searchParams.set("table", table);

    // Server-controlled: where clause + positional params — never from client
    for (const [key, value] of Object.entries(serverParams)) {
      url.searchParams.set(key, value);
    }

    // Forward Electric pagination params the client sends per request
    for (const param of ["offset", "handle", "live", "live_sse"]) {
      const value = clientQuery[param];
      if (value !== undefined) {
        url.searchParams.set(param, value);
      }
    }

    this.logger.info(
      { table, electricUrl: url.toString() },
      "proxying electric shape",
    );

    const upstream = await fetch(url.toString());

    res.status(upstream.status);

    // Headers we must NOT forward from Electric's response:
    //   content-encoding — Node fetch decodes the body; re-sending the header
    //     would tell the client to decode again and corrupt the data.
    //   access-control-* — Electric returns ACAO: * which overwrites the
    //     NestJS CORS middleware header (ACAO: http://localhost:5173). Browsers
    //     reject credentials:include responses when ACAO is *, causing CORS errors.
    //     We replace access-control-expose-headers with an explicit list of the
    //     electric-* headers the client SDK needs to read (see below).
    const SKIP_UPSTREAM_HEADERS = new Set([
      "content-encoding",
      "access-control-allow-origin",
      "access-control-allow-credentials",
      "access-control-allow-methods",
      "access-control-allow-headers",
      "access-control-expose-headers",
    ]);

    for (const [key, value] of upstream.headers.entries()) {
      if (!SKIP_UPSTREAM_HEADERS.has(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    }

    // Electric sends `access-control-expose-headers: *` which we block above
    // (wildcards are rejected by browsers on credentialed requests). Instead
    // enumerate the Electric headers the client SDK needs to read.
    res.setHeader(
      "Access-Control-Expose-Headers",
      [
        "electric-offset",
        "electric-handle",
        "electric-schema",
        "electric-cursor",
        "electric-chunk-last-offset",
        "electric-up-to-date",
        "electric-global-last-seen-lsn",
      ].join(", "),
    );

    if (!upstream.body) {
      res.end();
      return;
    }

    // Stream body to client — handles both batched responses and long-lived SSE
    const reader = upstream.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        // Respect backpressure: wait for drain before writing more
        const ok = res.write(Buffer.from(value));
        if (!ok) {
          await new Promise<void>((resolve) => res.once("drain", resolve));
        }
      }
    } finally {
      res.end();
    }
  }
}
