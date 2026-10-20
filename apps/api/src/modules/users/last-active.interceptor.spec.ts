import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { of } from 'rxjs';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import {
  createPrismaMock,
  createRedisServiceFake,
  createTestingModule,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  type PrismaMock,
} from '@test/index';
import { LastActiveInterceptor } from './last-active.interceptor';
import { LAST_ACTIVE_THROTTLE_S, lastActiveKey } from './users.constants';

function httpContext(user?: Record<string, unknown>): ExecutionContext {
  return {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

function gqlContext(user?: Record<string, unknown>): ExecutionContext {
  const args = [{}, {}, { req: { user } }, {}];
  return {
    getType: () => 'graphql',
    getArgs: () => args,
    getArgByIndex: (i: number) => args[i],
    getClass: () => class {},
    getHandler: () => () => undefined,
  } as unknown as ExecutionContext;
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('LastActiveInterceptor', () => {
  let interceptor: LastActiveInterceptor;
  let prisma: PrismaMock;
  let redis: RedisService;
  const next: CallHandler = { handle: () => of('result') };
  const member = { id: 'u1', sessionId: 's1' };

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    redis = createRedisServiceFake();
    // ioredis-mock instances on the same host:port share one store, so start each test empty.
    await redis.getClient().flushall();
    const module = await createTestingModule(
      [LastActiveInterceptor],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
      ],
    );
    interceptor = module.get(LastActiveInterceptor);
  });

  afterEach(useRealClock);

  it('DIS-80: a member request stamps last_active_at and sets the 5-minute gate', async () => {
    interceptor.intercept(httpContext(member), next);
    await flush();
    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { lastActiveAt: TEST_NOW },
    });
    const ttl = await redis.getClient().ttl(lastActiveKey('u1'));
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(LAST_ACTIVE_THROTTLE_S);
  });

  it('DIS-80: reads the member from a GraphQL request too', async () => {
    interceptor.intercept(gqlContext(member), next);
    await flush();
    expect(prisma.user.updateMany).toHaveBeenCalledTimes(1);
  });

  it('DIS-80: a second request within 5 minutes writes nothing', async () => {
    interceptor.intercept(httpContext(member), next);
    await flush();
    interceptor.intercept(httpContext(member), next);
    await flush();
    expect(prisma.user.updateMany).toHaveBeenCalledTimes(1);
  });

  it('DIS-80: staff requests never touch it', async () => {
    interceptor.intercept(httpContext({ id: 'a1', sessionId: 's1', role: 'SUPER_ADMIN' }), next);
    interceptor.intercept(httpContext(undefined), next);
    await flush();
    expect(prisma.user.updateMany).not.toHaveBeenCalled();
  });

  it('DIS-80: with Redis down nothing is written and the request still goes through', async () => {
    jest.spyOn(redis, 'getClient').mockImplementation(() => {
      throw new Error('redis down');
    });
    const values: unknown[] = [];
    interceptor.intercept(httpContext(member), next).subscribe((v) => values.push(v));
    await flush();
    expect(values).toEqual(['result']);
    expect(prisma.user.updateMany).not.toHaveBeenCalled();
  });
});
