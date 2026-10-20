import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RedisService } from '@core/redis/redis.service';
import { CRON_LOCK_TTL_S, CRON_OPTIONS, cronLockKey } from '@queue/core';
import { AccountDeletionService } from '../services/account-deletion.service';

/** ACC-108: hourly safety net for purge jobs lost from Redis. */
@Injectable()
export class AccountPurgeCron {
  private readonly logger = new Logger(AccountPurgeCron.name);

  constructor(
    private readonly deletion: AccountDeletionService,
    private readonly redis: RedisService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR, CRON_OPTIONS)
  async sweep() {
    try {
      await this.redis.runOnce(cronLockKey('users', 'purge-sweep'), CRON_LOCK_TTL_S.hour, async () => {
        const requeued = await this.deletion.requeueOverduePurges();
        if (requeued) this.logger.warn(`account_purge_requeued count=${requeued}`);
      });
    } catch (error) {
      this.logger.error(
        `Account purge sweep failed; will retry on the next run: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }
}
