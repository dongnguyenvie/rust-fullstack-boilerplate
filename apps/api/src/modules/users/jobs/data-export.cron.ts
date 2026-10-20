import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RedisService } from '@core/redis/redis.service';
import { CRON_LOCK_TTL_S, CRON_OPTIONS, cronLockKey } from '@queue/core';
import { DataExportService } from '../services/data-export.service';

/** ACC-144: deletes export files past their 7 days. */
@Injectable()
export class DataExportCron {
  private readonly logger = new Logger(DataExportCron.name);

  constructor(
    private readonly exports: DataExportService,
    private readonly redis: RedisService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR, CRON_OPTIONS)
  async expire() {
    try {
      await this.redis.runOnce(cronLockKey('users', 'export-expiry'), CRON_LOCK_TTL_S.hour, async () => {
        await this.exports.expireDue();
      });
    } catch (error) {
      this.logger.error(
        `Data export expiry failed; will retry on the next run: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }
}
