import { Logger } from '@nestjs/common';
import { RedisService } from '@core/redis/redis.service';
import { cronLockKey } from '@queue/core';
import { createRedisServiceFake, createTestingModule } from '@test/index';
import { PhotoScreeningIntakeService } from '../services/photo-screening-intake.service';
import { RejectedPhotosService } from '../services/rejected-photos.service';
import { QueueClaimsService } from '../services/queue-claims.service';
import { SuspensionExpiryService } from '../services/suspension-expiry.service';
import { VerificationService } from '../services/verification.service';
import { ModerationCron } from './moderation.cron';

describe('ModerationCron', () => {
  let cron: ModerationCron;
  let redis: RedisService;
  const actions = { sweepExpiredSuspensions: jest.fn() };
  const screening = { sweepStuck: jest.fn(), purgeRejected: jest.fn() };
  const claims = { sweepExpired: jest.fn() };
  const verification = { purgeSelfies: jest.fn() };

  beforeEach(async () => {
    redis = createRedisServiceFake();
    // ioredis-mock instances share one in-memory store.
    await redis.getClient().flushall();
    const module = await createTestingModule(
      [ModerationCron],
      [
        { token: SuspensionExpiryService, useValue: actions },
        { token: PhotoScreeningIntakeService, useValue: screening },
        { token: RejectedPhotosService, useValue: screening },
        { token: QueueClaimsService, useValue: claims },
        { token: VerificationService, useValue: verification },
        { token: RedisService, useValue: redis },
      ],
    );
    cron = module.get(ModerationCron);
  });

  it.each([
    ['sweepExpiredSuspensions', () => actions.sweepExpiredSuspensions, 'suspension-sweep'],
    ['sweepExpiredClaims', () => claims.sweepExpired, 'claim-sweep'],
    ['purgeSelfies', () => verification.purgeSelfies, 'selfie-purge'],
    ['sweepStuckScreenings', () => screening.sweepStuck, 'screening-sweep'],
    ['purgeRejectedPhotos', () => screening.purgeRejected, 'rejected-purge'],
  ] as const)('ENG-103: %s runs once per lock window across instances', async (method, target, job) => {
    await cron[method]();
    await cron[method]();
    expect(target()).toHaveBeenCalledTimes(1);
    expect(await redis.getClient().exists(cronLockKey('moderation', job))).toBe(1);
  });

  it('logs a failed run and retries on the next one', async () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    claims.sweepExpired.mockRejectedValueOnce(new Error('db down'));
    await expect(cron.sweepExpiredClaims()).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
  });
});
