import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RedisService } from '@core/redis/redis.service';
import { CRON_LOCK_TTL_S, CRON_OPTIONS, cronLockKey } from '@queue/core';
import { SELFIE_PURGE_SCHEDULE } from '../moderation.constants';
import { PhotoScreeningIntakeService } from '../services/photo-screening-intake.service';
import { RejectedPhotosService } from '../services/rejected-photos.service';
import { QueueClaimsService } from '../services/queue-claims.service';
import { SuspensionExpiryService } from '../services/suspension-expiry.service';
import { VerificationService } from '../services/verification.service';

/** Moderation sweeps (ENG-103). Each service method logs its own failures. */
@Injectable()
export class ModerationCron {
  private readonly logger = new Logger(ModerationCron.name);

  constructor(
    private readonly suspensions: SuspensionExpiryService,
    private readonly screening: PhotoScreeningIntakeService,
    private readonly rejectedPhotos: RejectedPhotosService,
    private readonly claims: QueueClaimsService,
    private readonly verification: VerificationService,
    private readonly redis: RedisService,
  ) {}

  /** MOD-3: re-adds screenings whose job was lost and screens pending photos with no review row. */
  @Cron(CronExpression.EVERY_MINUTE, CRON_OPTIONS)
  async sweepStuckScreenings() {
    await this.run('screening-sweep', CRON_LOCK_TTL_S.minute, () => this.screening.sweepStuck());
  }

  /** 30 days after a rejection the held copy is deleted. */
  @Cron(CronExpression.EVERY_DAY_AT_3AM, CRON_OPTIONS)
  async purgeRejectedPhotos() {
    await this.run('rejected-purge', CRON_LOCK_TTL_S.day, () => this.rejectedPhotos.purgeRejected());
  }

  /** Backstop for lost suspension expiry jobs. */
  @Cron(CronExpression.EVERY_HOUR, CRON_OPTIONS)
  async sweepExpiredSuspensions() {
    await this.run('suspension-sweep', CRON_LOCK_TTL_S.hour, () =>
      this.suspensions.sweepExpiredSuspensions(),
    );
  }

  /** Expired claims are already free; this only keeps the table small. */
  @Cron(CronExpression.EVERY_HOUR, CRON_OPTIONS)
  async sweepExpiredClaims() {
    await this.run('claim-sweep', CRON_LOCK_TTL_S.hour, () => this.claims.sweepExpired());
  }

  /** MOD-67: selfies 30 days after the decision and stale started requests. */
  @Cron(SELFIE_PURGE_SCHEDULE, CRON_OPTIONS)
  async purgeSelfies() {
    await this.run('selfie-purge', CRON_LOCK_TTL_S.day, () => this.verification.purgeSelfies());
  }

  private async run(job: string, ttlS: number, fn: () => Promise<void>) {
    try {
      await this.redis.runOnce(cronLockKey('moderation', job), ttlS, fn);
    } catch (error) {
      this.logger.error(`Moderation ${job} failed; will retry on the next run.`, (error as Error).stack);
    }
  }
}
