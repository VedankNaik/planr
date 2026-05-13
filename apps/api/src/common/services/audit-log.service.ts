import { Injectable } from "@nestjs/common";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { db, auditLogs, type NewAuditLog, type AuditLog } from "@planr/db";
import { eq, desc } from "drizzle-orm";

export type AuditLogDto = Omit<AuditLog, "createdAt"> & { createdAt: string };

function serialize(row: AuditLog): AuditLogDto {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

@Injectable()
export class AuditLogService {
  constructor(
    @InjectPinoLogger(AuditLogService.name)
    private readonly logger: PinoLogger,
  ) {}

  async log(entry: Omit<NewAuditLog, "id" | "createdAt">): Promise<void> {
    await db.insert(auditLogs).values(entry);
    this.logger.info(
      {
        action: entry.action,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId,
        actorId: entry.actorId,
      },
      "audit log written",
    );
  }

  async listForWorkspace(
    workspaceId: string,
    limit = 50,
    offset = 0,
  ): Promise<AuditLogDto[]> {
    const rows = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.workspaceId, workspaceId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit)
      .offset(offset);

    return rows.map(serialize);
  }
}
