import { HttpStatus } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '@repo/core';
import { createRedisServiceFake } from '@test/index';
import { hashToMd5 } from '@core/utils/hash';
import { RateLimiterService } from './rate-limiter.service';
import {
  PUBLIC_RATE_LIMIT,
  PUBLIC_RATE_LIMIT_OPERATION_KEY,
  PUBLIC_RATE_LIMIT_WINDOW_KEY,
  PublicRateLimit,
  PublicRateLimitGuard,
  resolveClientIp,
} from './public-rate-limit.guard';
import { TooManyRequestsException } from './too-many-requests.exception';

class AuthResolver {
  @PublicRateLimit('auth.requestOtp', { windowSeconds: 60, max: 2 })
  requestOtp() {
    return true;
  }

  @PublicRateLimit('auth.signIn')
  signIn() {
    return true;
  }

  undecorated() {
    return true;
  }
}

function httpContext(handler: (...args: never[]) => unknown, req: Record<string, unknown>): ExecutionContext {
  return {
    getType: () => 'http',
    getHandler: () => handler,
    getClass: () => AuthResolver,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function gqlContext(req: Record<string, unknown> | undefined): ExecutionContext {
  return {
    getType: () => 'graphql',
    getHandler: () => AuthResolver.prototype.signIn,
    getClass: () => AuthResolver,
    getArgs: () => [{}, {}, { req }, {}],
    getArgByIndex: (i: number) => [{}, {}, { req }, {}][i],
  } as unknown as ExecutionContext;
}

describe('PublicRateLimitGuard', () => {
  let guard: PublicRateLimitGuard;
  let limiter: RateLimiterService;

  beforeEach(async () => {
    const redis = createRedisServiceFake();
    // ioredis-mock instances share one store: empty it so keys never leak between tests.
    await (redis.getClient() as unknown as { flushall(): Promise<unknown> }).flushall();
    limiter = new RateLimiterService(redis);
    guard = new PublicRateLimitGuard(new Reflector(), limiter);
  });

  it('ENG-81: PublicRateLimit stores the operation and window (default PUBLIC_RATE_LIMIT)', () => {
    const reflector = new Reflector();
    expect(reflector.get(PUBLIC_RATE_LIMIT_OPERATION_KEY, AuthResolver.prototype.signIn)).toBe('auth.signIn');
    expect(reflector.get(PUBLIC_RATE_LIMIT_WINDOW_KEY, AuthResolver.prototype.signIn)).toEqual(
      PUBLIC_RATE_LIMIT,
    );
    expect(PUBLIC_RATE_LIMIT).toEqual({ windowSeconds: 600, max: 10 });
  });

  it('ENG-81: allows up to `max` calls per IP, then refuses with RATE_LIMITED 429 and retryAfterSeconds (ENG-54)', async () => {
    const ctx = httpContext(AuthResolver.prototype.requestOtp, { ip: '1.2.3.4' });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);

    const error = await guard.canActivate(ctx).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TooManyRequestsException);
    const refusal = error as TooManyRequestsException;
    expect(refusal.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(refusal.code).toBe(ErrorCode.RATE_LIMITED);
    const retry = (refusal.getResponse() as { retryAfterSeconds: number }).retryAfterSeconds;
    expect(retry).toBeGreaterThan(0);
    expect(retry).toBeLessThanOrEqual(60);
  });

  it('ENG-81: counts each client IP separately and keys on a hash, never the raw IP', async () => {
    const consume = jest.spyOn(limiter, 'consume');
    await guard.canActivate(httpContext(AuthResolver.prototype.requestOtp, { ip: '1.1.1.1' }));
    await guard.canActivate(httpContext(AuthResolver.prototype.requestOtp, { ip: '1.1.1.1' }));
    await expect(
      guard.canActivate(httpContext(AuthResolver.prototype.requestOtp, { ip: '2.2.2.2' })),
    ).resolves.toBe(true);

    const key = consume.mock.calls[0]?.[0];
    expect(key).toBe(`rl:auth.requestOtp:${hashToMd5('ip:1.1.1.1')}`);
    expect(key).not.toContain('1.1.1.1');
    expect(consume).toHaveBeenCalledWith(key, 2, 60);
  });

  it('falls back to Class.handler as the operation name when undecorated', async () => {
    const consume = jest.spyOn(limiter, 'consume');
    await guard.canActivate(httpContext(AuthResolver.prototype.undecorated, { ip: '1.1.1.1' }));
    expect(consume.mock.calls[0]?.[0]).toMatch(/^rl:AuthResolver\.undecorated:/);
    expect(consume.mock.calls[0]?.slice(1)).toEqual([PUBLIC_RATE_LIMIT.max, PUBLIC_RATE_LIMIT.windowSeconds]);
  });
});

describe('resolveClientIp', () => {
  it('ENG-81: reads req.ip (never x-forwarded-for) in an HTTP context', () => {
    const req = { ip: ' 9.9.9.9 ', headers: { 'x-forwarded-for': '6.6.6.6' } };
    expect(resolveClientIp(httpContext(AuthResolver.prototype.signIn, req))).toBe('9.9.9.9');
  });

  it('falls back to the socket address, then "unknown"', () => {
    expect(
      resolveClientIp(httpContext(AuthResolver.prototype.signIn, { socket: { remoteAddress: '8.8.8.8' } })),
    ).toBe('8.8.8.8');
    expect(resolveClientIp(httpContext(AuthResolver.prototype.signIn, {}))).toBe('unknown');
  });

  it('reads the request from the GraphQL context', () => {
    expect(resolveClientIp(gqlContext({ ip: '7.7.7.7' }))).toBe('7.7.7.7');
    expect(resolveClientIp(gqlContext(undefined))).toBe('unknown');
  });
});
