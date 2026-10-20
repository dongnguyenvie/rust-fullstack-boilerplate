import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RedisService } from '@core/redis/redis.service';
import { CRON_LOCK_TTL_S, CRON_OPTIONS, cronLockKey } from '@queue/core';
import { SpotifyService } from './spotify.service';

/** PRO-163: daily, re-reads top artists of accounts not refreshed for 7 days. */
@Injectable()
export class SpotifyCron {
  private readonly logger = new Logger(SpotifyCron.name);

  constructor(
    private readonly spotify: SpotifyService,
    private readonly redis: RedisService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_4AM, CRON_OPTIONS)
  async refresh() {
    try {
      await this.redis.runOnce(cronLockKey('profiles', 'spotify-refresh'), CRON_LOCK_TTL_S.day, () =>
        this.spotify.refreshStale(),
      );
    } catch (error) {
      this.logger.error('Spotify refresh failed; will retry on the next run.', (error as Error).stack);
    }
  }
}
