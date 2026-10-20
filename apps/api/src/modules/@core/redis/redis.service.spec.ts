import { createRedisServiceFake, useFixedClock, useRealClock } from '@test/index';
import type { RedisService } from './redis.service';

describe('RedisService', () => {
  let redis: RedisService;

  beforeEach(async () => {
    redis = createRedisServiceFake();
    // ioredis-mock instances share one store: empty it so keys never leak between tests.
    await (redis.getClient() as unknown as { flushall(): Promise<unknown> }).flushall();
  });
  afterEach(useRealClock);

  describe('acquireLock / releaseLockIfOwner', () => {
    it('grants the lock once until it is released', async () => {
      expect(await redis.acquireLock('lock:a', 60, 't1')).toBe(true);
      expect(await redis.acquireLock('lock:a', 60, 't2')).toBe(false);
      expect(await redis.releaseLockIfOwner('lock:a', 't1')).toBe(1);
      expect(await redis.acquireLock('lock:a', 60, 't2')).toBe(true);
    });

    it('sets the TTL on the lock', async () => {
      await redis.acquireLock('lock:a', 30, 't1');
      const ttl = await redis.getClient().ttl('lock:a');
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(30);
    });

    it('never frees a lock held by another token', async () => {
      await redis.acquireLock('lock:a', 60, 'mine');
      expect(await redis.releaseLockIfOwner('lock:a', 'other')).toBe(0);
      expect(await redis.get('lock:a')).toBe('mine');
    });

    it('returns 0 when releasing a missing lock', async () => {
      expect(await redis.releaseLockIfOwner('lock:none', 'x')).toBe(0);
    });
  });

  describe('runOnce', () => {
    it('ENG-103: runs the body once per tick across instances', async () => {
      const other = createRedisServiceFake();
      // Share one store: both "instances" talk to the same Redis.
      (other as unknown as { client: unknown }).client = redis.getClient();
      const fn = jest.fn(async () => 'done');

      expect(await redis.runOnce('cron:x:y', 50, fn)).toBe('done');
      expect(await other.runOnce('cron:x:y', 50, fn)).toBeUndefined();
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('ENG-103: leaves the lock to expire after the run instead of releasing it', async () => {
      await redis.runOnce('cron:x:y', 50, async () => undefined);
      expect(await redis.exists('cron:x:y')).toBe(true);
      expect(await redis.getClient().ttl('cron:x:y')).toBeGreaterThan(0);
    });

    it('ENG-103: the next tick runs again once the TTL has passed', async () => {
      const clock = useFixedClock();
      const fn = jest.fn(async () => 1);
      await redis.runOnce('cron:x:y', 50, fn);
      clock.advance(51_000);
      expect(await redis.runOnce('cron:x:y', 50, fn)).toBe(1);
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('propagates an error thrown by the body (lock still held for the tick)', async () => {
      await expect(
        redis.runOnce('cron:x:y', 50, async () => Promise.reject(new Error('boom'))),
      ).rejects.toThrow('boom');
      expect(await redis.exists('cron:x:y')).toBe(true);
    });
  });

  describe('key and JSON helpers', () => {
    it('set / get / del / exists', async () => {
      await redis.set('k', 'v');
      expect(await redis.get('k')).toBe('v');
      expect(await redis.exists('k')).toBe(true);
      await redis.del('k');
      expect(await redis.get('k')).toBeNull();
      expect(await redis.exists('k')).toBe(false);
    });

    it('set with a TTL expires the key', async () => {
      await redis.set('k', 'v', 10);
      const ttl = await redis.getClient().ttl('k');
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(10);
      await redis.set('p', 'v');
      expect(await redis.getClient().ttl('p')).toBe(-1);
    });

    it('setJson / getJson round-trip a value', async () => {
      const value = { id: 'u1', tags: ['a'], n: 2, nested: { ok: true } };
      await redis.setJson('j', value, 60);
      expect(await redis.getJson<typeof value>('j')).toEqual(value);
    });

    it('getJson returns null for a missing key', async () => {
      expect(await redis.getJson('missing')).toBeNull();
    });
  });

  describe('shutdown', () => {
    it('flags closing on module destroy, before the client is quit', async () => {
      expect(redis.isClosing).toBe(false);
      redis.onModuleDestroy();
      expect(redis.isClosing).toBe(true);
      await redis.set('k', 'v');
      expect(await redis.get('k')).toBe('v');
    });

    it('disconnects when quit rejects', async () => {
      const client = redis.getClient();
      jest.spyOn(client, 'quit').mockRejectedValue(new Error('gone'));
      const disconnect = jest.spyOn(client, 'disconnect').mockImplementation(() => undefined);
      await redis.onApplicationShutdown();
      expect(disconnect).toHaveBeenCalled();
    });
  });
});
