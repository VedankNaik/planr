import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { lt } from "drizzle-orm";
import { db, sessions } from "@planr/db";
import { AppConfigService } from "../config/app-config.service";
import { EmailService } from "../email/email.service";
import { type Auth, createAuth } from "./auth.config";

@Injectable()
export class AuthService implements OnModuleInit, OnModuleDestroy {
  // The BA auth object is the single source of truth for all auth operations.
  // We expose it publicly so AuthGuard (and future services) can call
  // `auth.api.getSession()` without going through a method wrapper.
  readonly auth: Auth;

  // Periodic cleanup interval — cleared on shutdown to avoid keeping the
  // process alive after NestJS has begun graceful shutdown.
  private cleanupInterval: ReturnType<typeof setInterval> | null = null;

  constructor(
    @InjectPinoLogger(AuthService.name)
    private readonly logger: PinoLogger,
    private readonly config: AppConfigService,
    private readonly emailService: EmailService,
  ) {
    this.auth = createAuth({
      secret: this.config.betterAuth.secret,
      url: this.config.betterAuth.url,
      frontendUrl: this.config.frontendUrl,
      googleClientId: this.config.oauth.google.clientId,
      googleClientSecret: this.config.oauth.google.clientSecret,
      githubClientId: this.config.oauth.github.clientId,
      githubClientSecret: this.config.oauth.github.clientSecret,
      isDevelopment: this.config.isDevelopment,
      sendVerificationEmail: (email, url) =>
        this.emailService.sendVerificationEmail(email, url),
      sendPasswordResetEmail: (email, url) =>
        this.emailService.sendPasswordResetEmail(email, url),
      warn: (data, message) => this.logger.warn(data, message),
    });
  }

  async onModuleInit() {
    // Clean up expired sessions immediately on startup, then every 6 hours.
    // BA deletes expired sessions lazily (on getSession access), but sessions
    // that are never accessed again accumulate indefinitely. Accumulated
    // expired sessions have been observed to cause 500 errors in BA's
    // deleteSession path — keeping the table clean prevents this.
    await this.deleteExpiredSessions();
    this.cleanupInterval = setInterval(
      () => void this.deleteExpiredSessions(),
      6 * 60 * 60 * 1000,
    );
  }

  onModuleDestroy() {
    if (this.cleanupInterval !== null) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  private async deleteExpiredSessions() {
    try {
      const deleted = await db
        .delete(sessions)
        .where(lt(sessions.expiresAt, new Date()))
        .returning({ id: sessions.id });
      if (deleted.length > 0) {
        this.logger.info(
          { count: deleted.length },
          "deleted expired auth sessions",
        );
      }
    } catch (err) {
      // Non-fatal — log and continue. BA handles individual session expiry lazily.
      this.logger.error({ err }, "failed to delete expired auth sessions");
    }
  }
}
