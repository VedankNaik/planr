import { Injectable } from "@nestjs/common";
import { AppConfigService } from "../config/app-config.service";
import { type Auth, createAuth } from "./auth.config";

@Injectable()
export class AuthService {
  // The BA auth object is the single source of truth for all auth operations.
  // We expose it publicly so AuthGuard (and future services) can call
  // `auth.api.getSession()` without going through a method wrapper.
  readonly auth: Auth;

  constructor(private readonly config: AppConfigService) {
    this.auth = createAuth({
      secret: this.config.betterAuth.secret,
      url: this.config.betterAuth.url,
      frontendUrl: this.config.frontendUrl,
      googleClientId: this.config.oauth.google.clientId,
      googleClientSecret: this.config.oauth.google.clientSecret,
      githubClientId: this.config.oauth.github.clientId,
      githubClientSecret: this.config.oauth.github.clientSecret,
      resendApiKey: this.config.resendApiKey,
      isDevelopment: this.config.isDevelopment,
    });
  }
}
