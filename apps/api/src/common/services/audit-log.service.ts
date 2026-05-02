import { Injectable } from "@nestjs/common";
import { db, auditLogs, NewAuditLog } from "@planr/db";

@Injectable()
export class AuditLogService {
  async log(entry: Omit<NewAuditLog, "id" | "createdAt">): Promise<void> {
    await db.insert(auditLogs).values(entry);
  }
}
