import { HttpStatus, Logger } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '@repo/core';
import { createRedisServiceFake } from '@test/index';
import { DomainError } from '@core/errors/domain-error';
import type { RedisService } from '@core/redis/redis.service';
import {
  IDEMPOTENCY_OPTIONS_KEY,
  IdempotencyGuard,
  IdempotencyLockGuard,
} from './idempotency-guard.decorator';

class Resolver {
  @IdempotencyGuard({ fields: ['offerId'], ttl: 5_000 })
  sign() {
    return true;
  }

  @IdempotencyGuard()
  byIp() {
    return true;
  }

  plain() {
    return true;
  }
}

type Listener = () => void;

function gqlContext(handler: (...a: never[]) => unknown, args: Record<string, unknown>, ip = '1.1.1.1') {
  const listeners: Listener[] = [];
  const res = { on: (_e: string, cb: Listener) => listeners.push(cb) };
  const gqlArgs = [{}, args, { req: { ip }, res }, {}];
  const context = {
    getType: () => 'graphql',
    getHandler: () => handler,
    getClass: () => Resolver,
    getArgs: () => gqlArgs,
    getArgByIndex: (i: number) => gqlArgs[i],
  } as unknown as ExecutionContext;
  return { context, finish: () => listeners.forEach((cb) => cb()) };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('IdempotencyLockGuard', () => {
  let redis: RedisService;
  let guard: IdempotencyLockGuard;

  beforeEach(async () => {
    redis = createRedisServiceFake();
    // ioredis-mock instances share one store: empty it so keys never leak between tests.
    await (redis.getClient() as unknown as { flushall(): Promise<unknown> }).flushall();
    guard = new IdempotencyLockGuard(new Reflector(), redis);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('IdempotencyGuard stores its options with defaults', () => {
    const reflector = new Reflector();
    expect(reflector.get(IDEMPOTENCY_OPTIONS_KEY, Resolver.prototype.sign)).toEqual({
      fields: ['offerId'],
      ttl: 5_000,
    });
    expect(reflector.get(IDEMPOTENCY_OPTIONS_KEY, Resolver.prototype.byIp)).toEqual({
      fields: [],
      ttl: 10_000,
    });
  });

  it('lets an undecorated handler through without locking', async () => {
    const acquire = jest.spyOn(redis, 'acquireLock');
    await expect(guard.canActivate(gqlContext(Resolver.prototype.plain, {}).context)).resolves.toBe(true);
    expect(acquire).not.toHaveBeenCalled();
  });

  it('ENG-55: a concurrent call on the same resource gets OPERATION_IN_PROGRESS (409)', async () => {
    await expect(
      guard.canActivate(gqlContext(Resolver.prototype.sign, { input: { offerId: 'o1' } }).context),
    ).resolves.toBe(true);
    const error = await guard
      .canActivate(gqlContext(Resolver.prototype.sign, { input: { offerId: 'o1' } }).context)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainError);
    expect((error as DomainError).code).toBe(ErrorCode.OPERATION_IN_PROGRESS);
    expect((error as DomainError).getStatus()).toBe(HttpStatus.CONFLICT);
  });

  it('locks per resource: another offerId (root or input arg) is not blocked', async () => {
    await guard.canActivate(gqlContext(Resolver.prototype.sign, { input: { offerId: 'o1' } }).context);
    await expect(
      guard.canActivate(gqlContext(Resolver.prototype.sign, { offerId: 'o2' }).context),
    ).resolves.toBe(true);
  });

  it('releases the lock when the response finishes', async () => {
    const first = gqlContext(Resolver.prototype.sign, { input: { offerId: 'o1' } });
    await guard.canActivate(first.context);
    first.finish();
    await flush();
    await expect(
      guard.canActivate(gqlContext(Resolver.prototype.sign, { input: { offerId: 'o1' } }).context),
    ).resolves.toBe(true);
  });

  it('uses the ttl option in seconds (rounded up, at least 1)', async () => {
    const acquire = jest.spyOn(redis, 'acquireLock');
    await guard.canActivate(gqlContext(Resolver.prototype.sign, { input: { offerId: 'o1' } }).context);
    expect(acquire.mock.calls[0]?.[1]).toBe(5);
  });

  it('falls back to the caller IP without configured fields', async () => {
    await guard.canActivate(gqlContext(Resolver.prototype.byIp, {}, '1.1.1.1').context);
    await expect(guard.canActivate(gqlContext(Resolver.prototype.byIp, {}, '2.2.2.2').context)).resolves.toBe(
      true,
    );
    await expect(
      guard.canActivate(gqlContext(Resolver.prototype.byIp, {}, '1.1.1.1').context),
    ).rejects.toBeInstanceOf(DomainError);
  });
});
