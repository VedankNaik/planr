import { Module } from "@nestjs/common";
import { AuditLogService } from "./services/audit-log.service";
import { ActivityService } from "./services/activity.service";

@Module({
  providers: [AuditLogService, ActivityService],
  exports: [AuditLogService, ActivityService],
})
export class CommonModule {}
