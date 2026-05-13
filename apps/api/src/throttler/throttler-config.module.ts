import { Module } from "@nestjs/common";
import { AppConfigModule } from "../config/config.module";
import { AppConfigService } from "../config/app-config.service";
import { ThrottlerRedisStorageService } from "./throttler-redis-storage.service";

@Module({
  imports: [AppConfigModule],
  providers: [
    {
      provide: ThrottlerRedisStorageService,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) =>
        new ThrottlerRedisStorageService(config.redisUrl),
    },
  ],
  exports: [ThrottlerRedisStorageService],
})
export class ThrottlerConfigModule {}
