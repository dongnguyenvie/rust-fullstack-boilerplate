import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ChatsService } from './chats.service';

/** CHA-27: purges conversations closed more than 180 days ago; CHA-93: scrubs old unsent content. */
@Injectable()
export class ChatsRetentionCron {
  private readonly logger = new Logger(ChatsRetentionCron.name);
  constructor(private readonly chats: ChatsService) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM, { waitForCompletion: true })
  async purge() {
    try {
      const purged = await this.chats.purgeClosed();
      if (purged) this.logger.log(`Purged ${purged} closed conversations.`);
      const scrubbed = await this.chats.scrubUnsent();
      if (scrubbed) this.logger.log(`Scrubbed ${scrubbed} unsent messages.`);
    } catch (error) {
      this.logger.error('Chat retention purge failed; will retry on the next run.', (error as Error).stack);
    }
  }
}
