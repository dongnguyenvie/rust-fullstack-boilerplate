import { createRedisServiceFake, createTestingModule, useFixedClock, useRealClock } from '@test/index';
import { Logger } from '@nestjs/common';
import { RedisService } from '@core/redis/redis.service';
import { RateLimiterService } from './rate-limiter.service';

describe('RateLimiterService', () => {
  let limiter: RateLimiterService;
  let redis: RedisService;

  beforeEach(async () => {
    redis = createRedisServiceFake();
    const module = await createTestingModule(
      [RateLimiterService],
      [{ token: RedisService, useValue: redis }],
    );
    limiter = module.get(RateLimiterService);
    // ioredis-mock instances share one store: empty it so keys never leak between tests.
    await (redis.getClient() as unknown as { flushall(): Promise<unknown> }).flushall();
  });
  afterEach(() => {
    useRealClock();
    jest.restoreAllMocks();
  });

  it('ENG-82: consume allows `limit` calls in a window, then refuses', async () => {
    for (let i = 0; i < 3; i++) expect(await limiter.consume('k', 3, 60)).toBe(true);
    expect(await limiter.consume('k', 3, 60)).toBe(false);
  });

  it('ENG-82: counts each key separately', async () => {
    await limiter.consume('a', 1, 60);
    expect(await limiter.consume('a', 1, 60)).toBe(false);
    expect(await limiter.consume('b', 1, 60)).toBe(true);
  });

  it('ENG-82: the window is fixed from the first hit and resets after it', async () => {
    const clock = useFixedClock();
    expect(await limiter.consume('k', 1, 60)).toBe(true);
    clock.advance(30_000);
    expect(await limiter.consume('k', 1, 60)).toBe(false);
    clock.advance(31_000);
    expect(await limiter.consume('k', 1, 60)).toBe(true);
  });

  it('ENG-82: hit returns the running count and used reads it', async () => {
    expect(await limiter.used('k')).toBe(0);
    expect(await limiter.hit('k', 60)).toBe(1);
    expect(await limiter.hit('k', 60)).toBe(2);
    expect(await limiter.used('k')).toBe(2);
  });

  it('ENG-83: retryAfter is the TTL left in the window', async () => {
    const clock = useFixedClock();
    await limiter.hit('k', 60);
    clock.advance(20_000);
    const retry = await limiter.retryAfter('k', 60);
    expect(retry).toBeGreaterThan(0);
    expect(retry).toBeLessThanOrEqual(40);
  });

  it('ENG-83: retryAfter is the whole window when the key is unknown', async () => {
    expect(await limiter.retryAfter('none', 600)).toBe(600);
  });

  describe('with Redis down', () => {
    beforeEach(() => {
      jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      jest.spyOn(redis, 'getClient').mockImplementation(() => {
        throw new Error('ECONNREFUSED');
      });
    });

    it('ENG-82: fails open', async () => {
      expect(await limiter.hit('k', 60)).toBeNull();
      expect(await limiter.consume('k', 0, 60)).toBe(true);
      expect(await limiter.used('k')).toBe(0);
    });

    it('ENG-83: retryAfter falls back to the whole window', async () => {
      expect(await limiter.retryAfter('k', 90)).toBe(90);
    });
  });
});
