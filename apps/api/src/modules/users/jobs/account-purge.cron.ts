import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AccountDeletionService } from '../services/account-deletion.service';

/** ACC-108: hourly safety net for purge jobs lost from Redis. */
@Injectable()
export class AccountPurgeCron {
  private readonly logger = new Logger(AccountPurgeCron.name);

  constructor(private readonly deletion: AccountDeletionService) {}

  @Cron(CronExpression.EVERY_HOUR, { waitForCompletion: true })
  async sweep() {
    try {
      const requeued = await this.deletion.requeueOverduePurges();
      if (requeued) this.logger.warn(`account_purge_requeued count=${requeued}`);
    } catch (error) {
      this.logger.error(`Account purge sweep failed; will retry on the next run: ${(error as Error).message}`, (error as Error).stack);
    }
  }
}
