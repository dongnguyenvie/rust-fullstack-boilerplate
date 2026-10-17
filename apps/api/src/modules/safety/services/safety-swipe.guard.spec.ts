import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '@core/prisma/prisma.service';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { RedisService } from '@core/redis/redis.service';
import {
  createEventsSpy,
  createPrismaMock,
  createRedisServiceFake,
  createTestingModule,
  useFixedClock,
  useRealClock,
  type PrismaMock,
} from '@test/index';
import { SAFETY_EVENTS } from '../safety.events';
import { SafetySwipeGuard } from './safety-swipe.guard';

const USER = 'aaaaaaaa-0000-4000-8000-000000000001';

describe('SafetySwipeGuard', () => {
  let guard: SafetySwipeGuard;
  let prisma: PrismaMock;
  let redis: RedisService;
  let events: ReturnType<typeof createEventsSpy>;

  beforeEach(async () => {
    prisma = createPrismaMock();
    redis = createRedisServiceFake();
    events = createEventsSpy();
    const module = await createTestingModule(
      [SafetySwipeGuard, RateLimiterService],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: EventEmitter2, useValue: events },
      ],
    );
    guard = module.get(SafetySwipeGuard);
    prisma.userFlag.findFirst.mockResolvedValue(null);
    await redis.getClient().flushall();
  });

  afterEach(useRealClock);

  const swipe = (times: number, now: Date) => Promise.all(Array.from({ length: times }, () => guard.consume(USER, now)));

  it('allows 60 swipes a minute and refuses the 61st with the window reset time (SAF-24)', async () => {
    const { now } = useFixedClock();
    const allowed = await swipe(60, now());
    expect(allowed.every((r) => r === null)).toBe(true);

    const resetsAt = await guard.consume(USER, now());
    expect(resetsAt).toBeInstanceOf(Date);
    expect(resetsAt!.getTime() - now().getTime()).toBeGreaterThan(0);
    expect(resetsAt!.getTime() - now().getTime()).toBeLessThanOrEqual(60_000);
    expect(events.named(SAFETY_EVENTS.capReached)).toHaveLength(0);
  });

  it('refuses past 1,000 a day and raises the daily cap event (SAF-24)', async () => {
    const { now } = useFixedClock();
    await redis.getClient().set(`safety:rl:swipe:day:${USER}`, '1000', 'EX', 86400);
    const resetsAt = await guard.consume(USER, now());
    expect(resetsAt!.getTime() - now().getTime()).toBeLessThanOrEqual(86_400_000);
    expect(resetsAt!.getTime() - now().getTime()).toBeGreaterThan(60_000);
    expect(events.named(SAFETY_EVENTS.capReached)[0]!.payload).toEqual({ userId: USER, cap: 'swipes.perDay' });
  });

  it('throttles to 20 an hour while a LIKE_EVERYONE flag is open (SAF-27)', async () => {
    const { now } = useFixedClock();
    prisma.userFlag.findFirst.mockResolvedValue({ id: 'f1' } as never);
    const allowed = await swipe(20, now());
    expect(allowed.every((r) => r === null)).toBe(true);
    const resetsAt = await guard.consume(USER, now());
    expect(resetsAt!.getTime() - now().getTime()).toBeGreaterThan(60_000);
    expect(resetsAt!.getTime() - now().getTime()).toBeLessThanOrEqual(3_600_000);
  });

  it('without an open flag the hourly throttle does not apply (SAF-27)', async () => {
    const { now } = useFixedClock();
    const results = await swipe(21, now());
    expect(results.every((r) => r === null)).toBe(true);
  });

  it('asks for a like-ratio check on every 50th allowed swipe (SAF-26)', async () => {
    const { now, advance } = useFixedClock();
    await swipe(49, now());
    expect(events.named(SAFETY_EVENTS.swipeCheckpoint)).toHaveLength(0);
    advance(60_000);
    await guard.consume(USER, now());
    expect(events.named(SAFETY_EVENTS.swipeCheckpoint)).toEqual([
      { event: SAFETY_EVENTS.swipeCheckpoint, payload: { userId: USER } },
    ]);
  });

  it('fails open when Redis is down', async () => {
    jest.spyOn(redis, 'getClient').mockImplementation(() => {
      throw new Error('down');
    });
    await expect(guard.consume(USER)).resolves.toBeNull();
  });
});
