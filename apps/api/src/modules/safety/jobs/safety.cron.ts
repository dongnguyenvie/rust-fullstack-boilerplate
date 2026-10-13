import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RedisService } from '@core/redis/redis.service';
import { CRON_LOCK_TTL_S, CRON_OPTIONS, cronLockKey } from '@queue/core';
import { SafetyFlagsService } from '../services/safety-flags.service';

/** Safety sweeps (ENG-103). Each service method logs its own failures. */
@Injectable()
export class SafetyCron {
  private readonly logger = new Logger(SafetyCron.name);

  constructor(
    private readonly flags: SafetyFlagsService,
    private readonly redis: RedisService,
  ) {}

  /** SAF-26: nightly pass over everyone who swiped in the last 24 h. */
  @Cron(CronExpression.EVERY_DAY_AT_4AM, CRON_OPTIONS)
  async likeRatio() {
    await this.run('like-ratio', () => this.flags.nightlyLikeRatio());
  }

  /** CHA-65: "Send anyway" rows are kept 90 days. */
  @Cron(CronExpression.EVERY_DAY_AT_4AM, CRON_OPTIONS)
  async purgeSentAnyway() {
    await this.run('sent-anyway-purge', () => this.flags.purgeOldSentAnyway());
  }

  private async run(job: string, fn: () => Promise<void>) {
    try {
      await this.redis.runOnce(cronLockKey('safety', job), CRON_LOCK_TTL_S.day, fn);
    } catch (error) {
      this.logger.error(`Safety ${job} failed; will retry on the next run.`, (error as Error).stack);
    }
  }
}
