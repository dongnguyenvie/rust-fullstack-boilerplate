import { Logger } from '@nestjs/common';
import { createRedisServiceFake, createTestingModule } from '@test/index';
import { RedisService } from '@core/redis/redis.service';
import { CRON_LOCK_TTL_S, cronLockKey } from '@queue/core';
import { DataExportService } from '../services/data-export.service';
import { DataExportCron } from './data-export.cron';

describe('DataExportCron', () => {
  let cron: DataExportCron;
  let redis: RedisService;
  const exports = { expireDue: jest.fn() };

  beforeEach(async () => {
    redis = createRedisServiceFake();
    // ioredis-mock instances share one store per host:port, so start each test empty.
    await redis.getClient().flushall();
    exports.expireDue.mockResolvedValue(0);
    const module = await createTestingModule(
      [DataExportCron],
      [
        { token: DataExportService, useValue: exports },
        { token: RedisService, useValue: redis },
      ],
    );
    cron = module.get(DataExportCron);
  });

  it('ACC-144: runs the expiry sweep under the hourly cron lock', async () => {
    const runOnce = jest.spyOn(redis, 'runOnce');

    await cron.expire();

    expect(runOnce).toHaveBeenCalledWith(
      cronLockKey('users', 'export-expiry'),
      CRON_LOCK_TTL_S.hour,
      expect.any(Function),
    );
    expect(exports.expireDue).toHaveBeenCalledTimes(1);
  });

  it('ACC-144: a second instance in the same hour skips the sweep (lock held)', async () => {
    await cron.expire();
    await cron.expire();

    expect(exports.expireDue).toHaveBeenCalledTimes(1);
  });

  it('ACC-144: a failing sweep is logged and does not throw; the next run retries', async () => {
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    exports.expireDue.mockRejectedValue(new Error('s3 down'));

    await expect(cron.expire()).resolves.toBeUndefined();
    expect(logged).toHaveBeenCalledWith(expect.stringContaining('s3 down'), expect.any(String));
    logged.mockRestore();
  });
});
