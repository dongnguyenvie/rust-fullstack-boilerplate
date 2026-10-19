import { createRedisServiceFake } from '@test/index';
import type { ChatsService } from '../chats.service';
import { ChatsRetentionCron } from './chats-retention.cron';

describe('ChatsRetentionCron (CHA-27, CHA-93)', () => {
  const chats = { purgeClosed: jest.fn(), scrubUnsent: jest.fn() };

  async function cron() {
    const redis = createRedisServiceFake();
    await redis.getClient().flushall();
    return { redis, cron: new ChatsRetentionCron(chats as unknown as ChatsService, redis) };
  }

  it('purges closed conversations and scrubs unsent content once per run', async () => {
    chats.purgeClosed.mockResolvedValue(2);
    chats.scrubUnsent.mockResolvedValue(3);
    await (await cron()).cron.purge();
    expect(chats.purgeClosed).toHaveBeenCalledTimes(1);
    expect(chats.scrubUnsent).toHaveBeenCalledTimes(1);
  });

  it('a failure is logged, not thrown, so the next run retries', async () => {
    chats.purgeClosed.mockRejectedValue(new Error('db down'));
    await expect((await cron()).cron.purge()).resolves.toBeUndefined();
    expect(chats.scrubUnsent).not.toHaveBeenCalled();
  });
});
