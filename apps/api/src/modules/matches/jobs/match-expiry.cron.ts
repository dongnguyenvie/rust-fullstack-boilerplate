import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RedisService } from '@core/redis/redis.service';
import { CRON_LOCK_TTL_S, CRON_OPTIONS, cronLockKey } from '@queue/core';
import { MatchExpiryService } from '../services/match-expiry.service';

/** MAT-62: hourly backstop for expiry jobs that were lost. */
@Injectable()
export class MatchExpiryCron {
  private readonly logger = new Logger(MatchExpiryCron.name);
  constructor(
    private readonly expiry: MatchExpiryService,
    private readonly redis: RedisService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR, CRON_OPTIONS)
  async sweep() {
    try {
      await this.redis.runOnce(cronLockKey('matches', 'expiry-sweep'), CRON_LOCK_TTL_S.hour, async () => {
        const ended = await this.expiry.sweep();
        if (ended) this.logger.log(`Expired ${ended} matches in the sweep.`);
      });
    } catch (error) {
      this.logger.error('Match expiry sweep failed; will retry on the next run.', (error as Error).stack);
    }
  }
}
