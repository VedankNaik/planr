import { Module } from "@nestjs/common";
import { WebhooksController } from "./webhooks.controller";
import { WebhooksService } from "./webhooks.service";
import { WebhookDispatcherService } from "./webhook-dispatcher.service";
import { AuthModule } from "../auth/auth.module";
import { WorkspaceRoleGuard } from "../workspaces/workspace-role.guard";
import { QueueModule } from "../queue/queue.module";

@Module({
  imports: [AuthModule, QueueModule],
  controllers: [WebhooksController],
  providers: [WebhooksService, WebhookDispatcherService, WorkspaceRoleGuard],
  exports: [WebhookDispatcherService],
})
export class WebhooksModule {}
