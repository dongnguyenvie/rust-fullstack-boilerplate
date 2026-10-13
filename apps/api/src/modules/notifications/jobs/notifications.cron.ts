import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RedisService } from '@core/redis/redis.service';
import { CRON_LOCK_TTL_S, CRON_OPTIONS, cronLockKey } from '@queue/core';
import { NotificationsService } from '../notifications.service';

/** NTF-10: purges tokens not seen for 90 days. */
@Injectable()
export class NotificationsCron {
  private readonly logger = new Logger(NotificationsCron.name);
  constructor(
    private readonly notifications: NotificationsService,
    private readonly redis: RedisService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_4AM, CRON_OPTIONS)
  async purge() {
    try {
      await this.redis.runOnce(cronLockKey('notifications', 'token-purge'), CRON_LOCK_TTL_S.day, async () => {
        const purged = await this.notifications.purgeStaleTokens();
        if (purged) this.logger.log(`Purged ${purged} stale push tokens.`);
      });
    } catch (error) {
      this.logger.error('Push token purge failed; will retry on the next run.', (error as Error).stack);
    }
  }
}
