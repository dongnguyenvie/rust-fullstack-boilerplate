import { Logger } from '@nestjs/common';
import { createRedisServiceFake } from '@test/index';
import type { RedisService } from '@core/redis/redis.service';
import { CRON_LOCK_TTL_S, cronLockKey } from '@queue/core';
import { AccountPurgeCron } from './account-purge.cron';

describe('AccountPurgeCron', () => {
  let redis: RedisService;
  let deletion: { requeueOverduePurges: jest.Mock };
  let cron: AccountPurgeCron;
  const lockKey = cronLockKey('users', 'purge-sweep');

  beforeAll(() => Logger.overrideLogger(false));

  beforeEach(async () => {
    redis = createRedisServiceFake();
    // ioredis-mock instances share one in-memory store per host:port, so start each test empty.
    await (redis.getClient() as unknown as { flushall(): Promise<unknown> }).flushall();
    deletion = { requeueOverduePurges: jest.fn(async () => 0) };
    cron = new AccountPurgeCron(deletion as never, redis);
  });

  it('ACC-108: runs the sweep under the hourly cron lock', async () => {
    const runOnce = jest.spyOn(redis, 'runOnce');
    await cron.sweep();
    expect(runOnce).toHaveBeenCalledWith(lockKey, CRON_LOCK_TTL_S.hour, expect.any(Function));
    expect(deletion.requeueOverduePurges).toHaveBeenCalledTimes(1);
    expect(await redis.getClient().ttl(lockKey)).toBe(CRON_LOCK_TTL_S.hour);
  });

  it('ACC-108: skips the sweep when another instance holds the lock', async () => {
    await redis.acquireLock(lockKey, 60, 'other');
    await cron.sweep();
    expect(deletion.requeueOverduePurges).not.toHaveBeenCalled();
  });

  it('ACC-108: runs once per window even when fired twice', async () => {
    await cron.sweep();
    await cron.sweep();
    expect(deletion.requeueOverduePurges).toHaveBeenCalledTimes(1);
  });

  it('ACC-108: a failing sweep is logged and never throws (the next run retries)', async () => {
    deletion.requeueOverduePurges.mockRejectedValue(new Error('db down'));
    await expect(cron.sweep()).resolves.toBeUndefined();
  });
});
