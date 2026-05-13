import { NestFactory } from "@nestjs/core";
import { Logger } from "nestjs-pino";
import { AppModule } from "./app.module";
import { AppConfigService } from "./config/app-config.service";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));

  const config = app.get(AppConfigService);

  // `credentials: true` is required for BA's httpOnly cookie to be sent with
  // cross-origin requests. Without this, the browser drops the cookie on API
  // calls from the frontend (port 5173 → port 3000).
  app.enableCors({
    origin: config.frontendUrl,
    credentials: true,
  });

  await app.listen(config.port);
}
bootstrap();
