import { HOUR_MS, SwipeErrorCode } from '@repo/core';
import { createRedisServiceFake, createTestingModule, useFixedClock, useRealClock } from '@test/index';
import { RedisService } from '@core/redis/redis.service';
import { SwipeAllowanceService } from './swipe-allowance.service';

describe('SwipeAllowanceService', () => {
  let service: SwipeAllowanceService;
  let redis: RedisService;

  beforeEach(async () => {
    redis = createRedisServiceFake();
    // ioredis-mock instances share one store.
    await redis.getClient().flushall();
    const module = await createTestingModule(
      [SwipeAllowanceService],
      [{ token: RedisService, useValue: redis }],
    );
    service = module.get(SwipeAllowanceService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    useRealClock();
  });

  it('reserves super likes until the local day allowance is used (DIS-40)', async () => {
    const { now } = useFixedClock();
    expect(await service.reserveSuperLike('u1', 'Asia/Ho_Chi_Minh', 2, now())).toBe(true);
    expect(await service.reserveSuperLike('u1', 'Asia/Ho_Chi_Minh', 2, now())).toBe(true);
    expect(await service.reserveSuperLike('u1', 'Asia/Ho_Chi_Minh', 2, now())).toBe(false);
  });

  it('counts each member separately', async () => {
    const { now } = useFixedClock();
    await service.reserveSuperLike('u1', 'UTC', 1, now());
    expect(await service.reserveSuperLike('u2', 'UTC', 1, now())).toBe(true);
  });

  it('refuses a like past the limit with the time the window frees up (DIS-31)', async () => {
    const { now } = useFixedClock();
    expect(await service.reserveLike('u1', 'a', 1, now())).toBeNull();
    const resetsAt = await service.reserveLike('u1', 'b', 1, now());
    expect(resetsAt).toBeInstanceOf(Date);
    expect(resetsAt!.getTime()).toBeGreaterThan(now().getTime());
  });

  it('DIS-31: resetsAt is the oldest like in the window + 12 h', async () => {
    const clock = useFixedClock();
    const first = clock.now();
    await service.reserveLike('u1', 'a', 2, first);
    clock.advance(HOUR_MS);
    await service.reserveLike('u1', 'b', 2, clock.now());
    expect(await service.reserveLike('u1', 'c', 2, clock.now())).toEqual(
      new Date(first.getTime() + 12 * HOUR_MS),
    );
  });

  it('DIS-31: a like older than 12 h leaves the window', async () => {
    const clock = useFixedClock();
    await service.reserveLike('u1', 'a', 1, clock.now());
    clock.advance(12 * HOUR_MS + 1);
    expect(await service.reserveLike('u1', 'b', 1, clock.now())).toBeNull();
    expect((await service.likeWindow('u1', clock.now())).used).toBe(1);
  });

  it('DIS-37: a null limit records the like without limiting', async () => {
    const { now } = useFixedClock();
    for (const t of ['a', 'b', 'c']) expect(await service.reserveLike('u1', t, null, now())).toBeNull();
    expect((await service.likeWindow('u1', now())).used).toBe(3);
  });

  it('DIS-35: refundLike gives the like back', async () => {
    const { now } = useFixedClock();
    await service.reserveLike('u1', 'a', 1, now());
    await service.refundLike('u1', 'a');
    expect(await service.likeWindow('u1', now())).toEqual({ used: 0, oldestExpiresAt: null });
  });

  it('DIS-32: likeWindow reports the count and when the oldest like frees up', async () => {
    const { now } = useFixedClock();
    await service.reserveLike('u1', 'a', 50, now());
    expect(await service.likeWindow('u1', now())).toEqual({
      used: 1,
      oldestExpiresAt: new Date(now().getTime() + 12 * HOUR_MS),
    });
  });

  it('DIS-33: the anti-bot cap refuses the 1,001st send in 24 h', async () => {
    const { now } = useFixedClock();
    const at = now().getTime();
    const args: (string | number)[] = [];
    for (let i = 0; i < 1000; i++) args.push(at, `t${i}`);
    await redis.getClient().zadd('swipes:sends:u1', ...args);
    expect(await service.reserveSend('u1', 'x', now())).toEqual(new Date(at + 24 * HOUR_MS));
    await service.refundSend('u1', 't0');
    expect(await service.reserveSend('u1', 'x', now())).toBeNull();
  });

  it('DIS-54: refundSuperLike gives one back for the day and never goes below zero', async () => {
    const { now } = useFixedClock();
    await service.reserveSuperLike('u1', 'UTC', 1, now());
    expect(await service.superLikesUsed('u1', 'UTC', now())).toBe(1);
    await service.refundSuperLike('u1', 'UTC', now());
    await service.refundSuperLike('u1', 'UTC', now());
    expect(await service.superLikesUsed('u1', 'UTC', now())).toBe(0);
  });

  it('DIS-41: the super-like day is the member’s local day', async () => {
    // 16:00 in Ho Chi Minh; 17:30 UTC is already the next local day there.
    const clock = useFixedClock('2026-03-15T16:59:00.000Z');
    await service.reserveSuperLike('u1', 'Asia/Ho_Chi_Minh', 1, clock.now());
    clock.set('2026-03-15T17:30:00.000Z');
    expect(await service.reserveSuperLike('u1', 'Asia/Ho_Chi_Minh', 1, clock.now())).toBe(true);
  });

  it.each([
    ['Asia/Ho_Chi_Minh', '2026-03-15T17:00:00.000Z'],
    ['UTC', '2026-03-16T00:00:00.000Z'],
    ['Not/AZone', '2026-03-16T00:00:00.000Z'],
  ])('DIS-41: nextLocalMidnight in %s is %s', (zone, expected) => {
    expect(service.nextLocalMidnight(zone, new Date('2026-03-15T09:00:00.000Z'))).toEqual(new Date(expected));
  });

  describe('Redis unreachable (DIS-38)', () => {
    beforeEach(() => {
      jest.spyOn(redis, 'getClient').mockImplementation(() => {
        throw new Error('ECONNREFUSED');
      });
    });

    it('DIS-38: reservations and reads fail closed with TEMPORARILY_UNAVAILABLE', async () => {
      await expect(service.reserveLike('u1', 'a', 50)).rejects.toMatchObject({
        code: SwipeErrorCode.TEMPORARILY_UNAVAILABLE,
      });
      await expect(service.reserveSend('u1', 'a')).rejects.toMatchObject({
        code: SwipeErrorCode.TEMPORARILY_UNAVAILABLE,
      });
      await expect(service.reserveSuperLike('u1', 'UTC', 1)).rejects.toMatchObject({
        code: SwipeErrorCode.TEMPORARILY_UNAVAILABLE,
      });
      await expect(service.likeWindow('u1')).rejects.toMatchObject({
        code: SwipeErrorCode.TEMPORARILY_UNAVAILABLE,
      });
      await expect(service.superLikesUsed('u1', 'UTC')).rejects.toMatchObject({
        code: SwipeErrorCode.TEMPORARILY_UNAVAILABLE,
      });
    });

    it('DIS-38: a refund is dropped, never thrown', async () => {
      await expect(service.refundLike('u1', 'a')).resolves.toBeNull();
      await expect(service.refundSend('u1', 'a')).resolves.toBeNull();
      await expect(service.refundSuperLike('u1', 'UTC')).resolves.toBeNull();
    });
  });

  it('DIS-38: a Redis call with no answer within 2 s counts as down', async () => {
    useFixedClock();
    jest.spyOn(redis.getClient(), 'eval').mockReturnValue(new Promise(() => undefined) as never);
    const pending = service.reserveLike('u1', 'a', 50);
    jest.advanceTimersByTime(2_000);
    await expect(pending).rejects.toMatchObject({ code: SwipeErrorCode.TEMPORARILY_UNAVAILABLE });
  });
});
