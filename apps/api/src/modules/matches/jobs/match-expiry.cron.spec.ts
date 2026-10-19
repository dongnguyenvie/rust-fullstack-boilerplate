import { RedisService } from '@core/redis/redis.service';
import { cronLockKey } from '@queue/core';
import { createRedisServiceFake, createTestingModule } from '@test/index';
import { MatchExpiryService } from '../services/match-expiry.service';
import { MatchExpiryCron } from './match-expiry.cron';

describe('MatchExpiryCron', () => {
  let cron: MatchExpiryCron;
  let redis: RedisService;
  const expiry = { sweep: jest.fn() };

  beforeEach(async () => {
    redis = createRedisServiceFake();
    await redis.getClient().flushall(); // ioredis-mock instances share one store
    expiry.sweep.mockResolvedValue(2);
    const module = await createTestingModule(
      [MatchExpiryCron],
      [
        { token: MatchExpiryService, useValue: expiry },
        { token: RedisService, useValue: redis },
      ],
    );
    cron = module.get(MatchExpiryCron);
  });

  it('MAT-62: the hourly sweep runs once per hour across instances (cron lock)', async () => {
    await cron.sweep();
    await cron.sweep();
    expect(expiry.sweep).toHaveBeenCalledTimes(1);
    expect(await redis.getClient().exists(cronLockKey('matches', 'expiry-sweep'))).toBe(1);
  });

  it('MAT-62: a failing sweep is logged and retried on the next run, never thrown', async () => {
    expiry.sweep.mockRejectedValue(new Error('db down'));
    await expect(cron.sweep()).resolves.toBeUndefined();
  });
});
