import * as path from "path";
import { Global, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AppConfigService } from "./app-config.service";
import { envSchema } from "./env.schema";

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // apps/api runs with CWD = apps/api/ — go up two levels to monorepo root
      envFilePath: [path.resolve(process.cwd(), "../../.env"), ".env"],
      validate: (config) => envSchema.parse(config),
    }),
  ],
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class AppConfigModule {}
