import * as Sentry from "@sentry/nestjs";
import { SentryGlobalFilter } from "@sentry/nestjs/setup";
import { NestFactory } from "@nestjs/core";
import { HttpAdapterHost } from "@nestjs/core";
import { Logger } from "nestjs-pino";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { AppConfigService } from "./config/app-config.service";

// Sentry must be initialized before NestFactory.create so that all
// NestJS lifecycle events and exceptions are captured from the start.
// process.env used directly — ConfigService not yet available before NestFactory.create
const sentryDsn = process.env.SENTRY_DSN;
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    environment: process.env.NODE_ENV ?? "development",
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    release: process.env.GIT_SHA ?? process.env.npm_package_version,
  });
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));

  // Capture all unhandled exceptions and report them to Sentry.
  // Must pass httpAdapter explicitly — SentryGlobalFilter extends NestJS's
  // BaseExceptionFilter which needs applicationRef to call isHeadersSent/reply.
  // When instantiated with `new` outside DI, @Inject() decorators don't run,
  // so httpAdapterHost is never populated and applicationRef stays undefined,
  // causing "Cannot read properties of undefined (reading 'isHeadersSent')".
  const { httpAdapter } = app.get(HttpAdapterHost);
  app.useGlobalFilters(new SentryGlobalFilter(httpAdapter));

  const config = app.get(AppConfigService);

  // Helmet adds security-related HTTP headers in one call:
  //   Content-Security-Policy, X-Frame-Options, X-Content-Type-Options,
  //   Strict-Transport-Security, X-DNS-Prefetch-Control, and others.
  // Must be registered before CORS so headers are present on every response
  // including preflight OPTIONS requests.
  app.use(helmet());

  // `credentials: true` is required for BA's httpOnly cookie to be sent with
  // cross-origin requests. Without this, the browser drops the cookie on API
  // calls from the frontend (port 5173 → port 3000).
  app.enableCors({
    origin: config.frontendUrl,
    credentials: true,
  });

  // Required for BullMQ workers to finish in-flight jobs before process exits.
  // Without this, SIGTERM kills the process immediately and orphans active jobs.
  app.enableShutdownHooks();

  // On Windows, Redis/BullMQ connections can hang during graceful shutdown,
  // keeping the port held after Ctrl+C. Force-exit after 3s if needed.
  process.on("SIGINT", () => {
    setTimeout(() => process.exit(0), 3000).unref();
  });

  await app.listen(config.port);
}
bootstrap();
