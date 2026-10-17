import { createRedisServiceFake, createTestingModule } from '@test/index';
import { RedisService } from '@core/redis/redis.service';
import { CRON_LOCK_TTL_S } from '@queue/core';
import { NotificationsService } from '../notifications.service';
import { NotificationsCron } from './notifications.cron';

jest.mock('../notifications.service', () => ({ NotificationsService: class {} }));

describe('NotificationsCron', () => {
  let cron: NotificationsCron;
  let redis: RedisService;
  let notifications: { purgeStaleTokens: jest.Mock };

  beforeEach(async () => {
    redis = createRedisServiceFake();
    await redis.getClient().flushall();
    notifications = { purgeStaleTokens: jest.fn().mockResolvedValue(2) };
    const module = await createTestingModule(
      [NotificationsCron],
      [
        { token: NotificationsService, useValue: notifications },
        { token: RedisService, useValue: redis },
      ],
    );
    cron = module.get(NotificationsCron);
  });

  it('NTF-10: purges stale tokens under the daily cron lock', async () => {
    const runOnce = jest.spyOn(redis, 'runOnce');
    await cron.purge();
    expect(runOnce).toHaveBeenCalledWith('cron:notifications:token-purge', CRON_LOCK_TTL_S.day, expect.any(Function));
    expect(notifications.purgeStaleTokens).toHaveBeenCalledTimes(1);
  });

  it('a second instance holding no lock does nothing', async () => {
    await cron.purge();
    await cron.purge();
    expect(notifications.purgeStaleTokens).toHaveBeenCalledTimes(1);
  });

  it('a failure is logged, not thrown', async () => {
    notifications.purgeStaleTokens.mockRejectedValue(new Error('db down'));
    await expect(cron.purge()).resolves.toBeUndefined();
  });
});
