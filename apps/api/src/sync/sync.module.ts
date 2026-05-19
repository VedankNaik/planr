import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { SyncController } from "./sync.controller";
import { SyncService } from "./sync.service";
import { AuthGuard } from "../common/guards/auth.guard";

@Module({
  imports: [AuthModule],
  controllers: [SyncController],
  providers: [SyncService, AuthGuard],
})
export class SyncModule {}
