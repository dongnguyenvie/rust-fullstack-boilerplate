import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RedisService } from '@core/redis/redis.service';
import { CRON_LOCK_TTL_S, CRON_OPTIONS, cronLockKey } from '@queue/core';
import { ChatRetentionService } from '../services/chat-retention.service';

/** CHA-27: purges conversations closed more than 180 days ago; CHA-93: scrubs old unsent content. */
@Injectable()
export class ChatsRetentionCron {
  private readonly logger = new Logger(ChatsRetentionCron.name);
  constructor(
    private readonly retention: ChatRetentionService,
    private readonly redis: RedisService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM, CRON_OPTIONS)
  async purge() {
    try {
      await this.redis.runOnce(cronLockKey('chats', 'retention'), CRON_LOCK_TTL_S.day, async () => {
        const purged = await this.retention.purgeClosed();
        if (purged) this.logger.log(`Purged ${purged} closed conversations.`);
        const scrubbed = await this.retention.scrubUnsent();
        if (scrubbed) this.logger.log(`Scrubbed ${scrubbed} unsent messages.`);
      });
    } catch (error) {
      this.logger.error('Chat retention purge failed; will retry on the next run.', (error as Error).stack);
    }
  }
}
