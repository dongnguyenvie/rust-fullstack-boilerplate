import { createRedisServiceFake } from '@test/index';
import { SpotifyCron } from './spotify.cron';
import type { SpotifyService } from './spotify.service';

describe('SpotifyCron (PRO-163)', () => {
  let redis: ReturnType<typeof createRedisServiceFake>;

  // ioredis-mock instances share one store, so the cron lock from a previous test would linger.
  beforeEach(async () => {
    redis = createRedisServiceFake();
    await redis.getClient().flushall();
  });

  it('PRO-163: the daily refresh runs once across instances (cron lock)', async () => {
    const refreshStale = jest.fn().mockResolvedValue(undefined);
    const cron = new SpotifyCron({ refreshStale } as unknown as SpotifyService, redis);
    await cron.refresh();
    await cron.refresh();
    expect(refreshStale).toHaveBeenCalledTimes(1);
  });

  it('PRO-163: a failing run is logged, never thrown', async () => {
    const refreshStale = jest.fn().mockRejectedValue(new Error('boom'));
    const cron = new SpotifyCron({ refreshStale } as unknown as SpotifyService, redis);
    await expect(cron.refresh()).resolves.toBeUndefined();
    expect(refreshStale).toHaveBeenCalledTimes(1);
  });
});
