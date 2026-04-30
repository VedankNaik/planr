import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "./env.schema";

@Injectable()
export class AppConfigService {
  constructor(private readonly config: ConfigService<Env, true>) {}

  get nodeEnv() {
    return this.config.get("NODE_ENV", { infer: true });
  }

  get port() {
    return this.config.get("PORT", { infer: true });
  }

  get databaseUrl() {
    return this.config.get("DATABASE_URL", { infer: true });
  }

  get redisUrl() {
    return this.config.get("REDIS_URL", { infer: true });
  }

  get electricUrl() {
    return this.config.get("ELECTRIC_URL", { infer: true });
  }

  get minio() {
    return {
      endpoint: this.config.get("MINIO_ENDPOINT", { infer: true }),
      port: this.config.get("MINIO_PORT", { infer: true }),
      accessKey: this.config.get("MINIO_ACCESS_KEY", { infer: true }),
      secretKey: this.config.get("MINIO_SECRET_KEY", { infer: true }),
      bucket: this.config.get("MINIO_BUCKET", { infer: true }),
      useSsl: this.config.get("MINIO_USE_SSL", { infer: true }),
    };
  }

  get betterAuth() {
    return {
      secret: this.config.get("BETTER_AUTH_SECRET", { infer: true }),
      url: this.config.get("BETTER_AUTH_URL", { infer: true }),
    };
  }

  get oauth() {
    return {
      google: {
        clientId: this.config.get("GOOGLE_CLIENT_ID", { infer: true }),
        clientSecret: this.config.get("GOOGLE_CLIENT_SECRET", { infer: true }),
      },
      github: {
        clientId: this.config.get("GITHUB_CLIENT_ID", { infer: true }),
        clientSecret: this.config.get("GITHUB_CLIENT_SECRET", { infer: true }),
      },
    };
  }

  get resendApiKey() {
    return this.config.get("RESEND_API_KEY", { infer: true });
  }

  get anthropicApiKey() {
    return this.config.get("ANTHROPIC_API_KEY", { infer: true });
  }

  get sentryDsn() {
    return this.config.get("SENTRY_DSN", { infer: true });
  }

  get frontendUrl() {
    return this.config.get("FRONTEND_URL", { infer: true });
  }

  get isDevelopment() {
    return this.nodeEnv === "development";
  }

  get isProduction() {
    return this.nodeEnv === "production";
  }
}
