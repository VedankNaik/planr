import { Module } from "@nestjs/common";
import { LoggerModule } from "nestjs-pino";
import { AuditLogService } from "./services/audit-log.service";
import { ActivityService } from "./services/activity.service";

@Module({
  imports: [LoggerModule],
  providers: [AuditLogService, ActivityService],
  exports: [AuditLogService, ActivityService],
})
export class CommonModule {}
