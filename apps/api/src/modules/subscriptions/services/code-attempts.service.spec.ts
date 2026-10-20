import { SubscriptionErrorCode } from '@repo/core';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { RedisService } from '@core/redis/redis.service';
import { createRedisServiceFake, createTestingModule } from '@test/index';
import { CODE_ATTEMPTS } from '../subscriptions.constants';
import { SubscriptionError } from '../subscriptions.errors';
import { CodeAttemptsService } from './code-attempts.service';

const USER = 'user-1';
const refused = () => Promise.reject(new SubscriptionError(SubscriptionErrorCode.PROMO_CODE_INVALID));

describe('CodeAttemptsService', () => {
  let service: CodeAttemptsService;
  let redis: RedisService;

  beforeEach(async () => {
    redis = createRedisServiceFake();
    // ioredis-mock instances share one in-memory store; start each test empty.
    const module = await createTestingModule(
      [CodeAttemptsService, RateLimiterService],
      [{ token: RedisService, useValue: redis }],
    );
    service = module.get(CodeAttemptsService);
  });

  const used = async () => Number((await redis.getClient().get(CODE_ATTEMPTS.key(USER))) ?? 0);

  it('SUB-29: runs the attempt and answers its result without counting a success', async () => {
    await expect(service.guard(USER, async () => 'ok')).resolves.toBe('ok');
    expect(await used()).toBe(0);
  });

  it('SUB-29: a refused code counts one failure in an hourly window and is rethrown', async () => {
    await expect(service.guard(USER, refused)).rejects.toMatchObject({
      code: SubscriptionErrorCode.PROMO_CODE_INVALID,
    });
    expect(await used()).toBe(1);
    expect(await redis.getClient().ttl(CODE_ATTEMPTS.key(USER))).toBe(CODE_ATTEMPTS.ttlS);
  });

  it('SUB-29: an error that is not a refusal does not count', async () => {
    await expect(service.guard(USER, () => Promise.reject(new Error('db down')))).rejects.toThrow('db down');
    expect(await used()).toBe(0);
  });

  it('SUB-29: after 10 failures in the hour the next attempt is TOO_MANY_ATTEMPTS with retryAfterSeconds', async () => {
    for (let i = 0; i < CODE_ATTEMPTS.limit; i += 1)
      await service.guard(USER, refused).catch(() => undefined);
    const attempt = jest.fn(async () => 'ok');
    const error = await service.guard(USER, attempt).catch((e: SubscriptionError) => e);
    expect(error).toBeInstanceOf(SubscriptionError);
    expect((error as SubscriptionError).code).toBe(SubscriptionErrorCode.TOO_MANY_ATTEMPTS);
    expect((error as SubscriptionError).getResponse()).toMatchObject({
      retryAfterSeconds: CODE_ATTEMPTS.ttlS,
    });
    expect(attempt).not.toHaveBeenCalled();
  });

  it('SUB-29: counts each member separately', async () => {
    for (let i = 0; i < CODE_ATTEMPTS.limit; i += 1)
      await service.guard(USER, refused).catch(() => undefined);
    await expect(service.guard('user-2', async () => 'ok')).resolves.toBe('ok');
  });
});
