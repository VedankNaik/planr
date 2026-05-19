import { NestFactory } from "@nestjs/core";
import { Logger } from "nestjs-pino";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { AppConfigService } from "./config/app-config.service";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));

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

  await app.listen(config.port);
}
bootstrap();
