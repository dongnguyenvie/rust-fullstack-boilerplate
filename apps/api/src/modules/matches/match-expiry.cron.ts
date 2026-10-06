import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { MatchExpiryService } from './match-expiry.service';

/** MAT-62: hourly backstop for expiry jobs that were lost. */
@Injectable()
export class MatchExpiryCron {
  private readonly logger = new Logger(MatchExpiryCron.name);
  constructor(private readonly expiry: MatchExpiryService) {}

  @Cron(CronExpression.EVERY_HOUR, { waitForCompletion: true })
  async sweep() {
    try {
      const ended = await this.expiry.sweep();
      if (ended) this.logger.log(`Expired ${ended} matches in the sweep.`);
    } catch (error) {
      this.logger.error('Match expiry sweep failed; will retry on the next run.', (error as Error).stack);
    }
  }
}
