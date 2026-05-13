import { Module } from "@nestjs/common";
import { AppConfigModule } from "../config/config.module";
import { EmailModule } from "../email/email.module";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";

@Module({
  imports: [AppConfigModule, EmailModule],
  controllers: [AuthController],
  providers: [AuthService],
  // Export AuthService so other modules can inject it (e.g. AuthGuard, WorkspacesModule).
  // Guards are not imported here — they live in common/ and are applied per-controller.
  exports: [AuthService],
})
export class AuthModule {}
