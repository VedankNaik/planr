import * as Sentry from "@sentry/nestjs";
import { SentryGlobalFilter } from "@sentry/nestjs/setup";
import { execSync } from "child_process";
import { NestFactory } from "@nestjs/core";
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

function killPort(port: number): void {
  if (process.platform !== "win32") return;
  try {
    const out = execSync("netstat -ano").toString();
    for (const line of out.split("\n")) {
      if (line.includes(`:${port} `) && line.includes("LISTENING")) {
        const pid = line.trim().split(/\s+/).pop();
        if (pid && pid !== String(process.pid)) {
          execSync(`taskkill /F /PID ${pid}`, { stdio: "ignore" });
        }
        return;
      }
    }
  } catch {
    // port already free
  }
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));

  // Capture all unhandled exceptions and report them to Sentry
  app.useGlobalFilters(new SentryGlobalFilter());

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

  try {
    await app.listen(config.port);
  } catch (err: any) {
    if (err.code === "EADDRINUSE") {
      killPort(config.port);
      await new Promise((r) => setTimeout(r, 500));
      await app.listen(config.port);
    } else {
      throw err;
    }
  }
}
bootstrap();
