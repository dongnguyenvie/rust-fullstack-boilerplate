import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RedisService } from '@core/redis/redis.service';
import { CRON_LOCK_TTL_S, CRON_OPTIONS, cronLockKey } from '@queue/core';
import { FilesService } from '../files.service';
@Injectable()
export class FilesCleanupCron {
  private readonly logger = new Logger(FilesCleanupCron.name);
  constructor(
    private readonly files: FilesService,
    private readonly redis: RedisService,
  ) {}
  @Cron(CronExpression.EVERY_HOUR, CRON_OPTIONS)
  async cleanup() {
    try {
      await this.redis.runOnce(cronLockKey('files', 'cleanup'), CRON_LOCK_TTL_S.hour, async () => {
        await this.files.cleanupOrphans();
      });
    } catch (error) {
      this.logger.error('File cleanup failed; will retry on the next run.', (error as Error).stack);
    }
  }
}
