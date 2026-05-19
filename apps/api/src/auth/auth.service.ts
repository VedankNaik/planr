import { Injectable } from "@nestjs/common";
import { InjectPinoLogger, PinoLogger } from "nestjs-pino";
import { AppConfigService } from "../config/app-config.service";
import { EmailService } from "../email/email.service";
import { type Auth, createAuth } from "./auth.config";

@Injectable()
export class AuthService {
  // The BA auth object is the single source of truth for all auth operations.
  // We expose it publicly so AuthGuard (and future services) can call
  // `auth.api.getSession()` without going through a method wrapper.
  readonly auth: Auth;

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
}
