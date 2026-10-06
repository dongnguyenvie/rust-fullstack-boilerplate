import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { NotificationsService } from './notifications.service';

/** NTF-10: purges tokens not seen for 90 days. */
@Injectable()
export class NotificationsCron {
  private readonly logger = new Logger(NotificationsCron.name);
  constructor(private readonly notifications: NotificationsService) {}

  @Cron(CronExpression.EVERY_DAY_AT_4AM, { waitForCompletion: true })
  async purge() {
    try {
      const purged = await this.notifications.purgeStaleTokens();
      if (purged) this.logger.log(`Purged ${purged} stale push tokens.`);
    } catch (error) {
      this.logger.error('Push token purge failed; will retry on the next run.', (error as Error).stack);
    }
  }
}
