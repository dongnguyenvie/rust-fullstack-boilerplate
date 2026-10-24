import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  ConsumableKind,
  PaidFeature,
  QuotaKind,
  SubscriptionTier,
  SuperLikeSource,
  SwipeAction,
  SwipeErrorCode,
  TIER_ENTITLEMENTS,
  TIER_QUOTAS,
  HOUR_MS,
} from '@repo/core';
import type { Swipe, SwipeRewind, User } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { BLOCK_CHECKER, ProfilesService } from '@modules/profiles';
import { BalanceService } from '@modules/subscriptions';
import { ENTITLEMENT_SERVICE } from '@core/entitlements/entitlement.port';
import {
  buildUser,
  createEventsSpy,
  createPrismaMock,
  createRedisServiceFake,
  createTestingModule,
  useFixedClock,
  useRealClock,
  uuid,
  type PrismaMock,
} from '@test/index';
import { SentLikesService } from './services/sent-likes.service';
import { SwipeAllowanceService } from './services/swipe-allowance.service';
import { SwipeLimitsService } from './services/swipe-limits.service';
import { SwipeRewindService } from './services/swipe-rewind.service';
import { SWIPE_GUARD } from './swipe.guard';
import { SWIPE_MATCHER, type SwipeMatchRef } from './swipe.matcher';
import { SWIPE_EVENTS } from './swipes.events';
import { SwipesService } from './swipes.service';

/** The refusal a promise rejects with: its code and the extra body fields. */
async function refusal(promise: Promise<unknown>): Promise<Record<string, unknown>> {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse: () => Record<string, unknown> }).getResponse();
  }
  throw new Error('expected a refusal');
}

/**
 * A small in-memory store behind the Prisma mock: users, swipes, rewinds and
 * approved-photo counts. Enough for the queries `SwipesService` makes.
 */
function seedStore(prisma: PrismaMock) {
  const users = new Map<string, User>();
  const photos = new Map<string, number>();
  let swipes: Swipe[] = [];
  const rewinds: SwipeRewind[] = [];

  prisma.user.findUnique.mockImplementation(((args: { where: { id: string } }) =>
    Promise.resolve(users.get(args.where.id) ?? null)) as never);
  prisma.swipe.findUnique.mockImplementation(((args: {
    where: { swiperId_targetId: { swiperId: string; targetId: string } };
  }) => {
    const { swiperId, targetId } = args.where.swiperId_targetId;
    return Promise.resolve(swipes.find((s) => s.swiperId === swiperId && s.targetId === targetId) ?? null);
  }) as never);
  prisma.swipe.findFirst.mockImplementation(((args: {
    where: { swiperId: string; targetId?: string; action?: { in: string[] } };
  }) => {
    const w = args.where;
    const rows = swipes
      .filter(
        (s) =>
          s.swiperId === w.swiperId &&
          (!w.targetId || s.targetId === w.targetId) &&
          (!w.action || w.action.in.includes(s.action)),
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1));
    return Promise.resolve(rows[0] ?? null);
  }) as never);
  prisma.swipe.create.mockImplementation(((args: { data: Partial<Swipe> }) => {
    const row = { id: uuid(), isPriority: false, superLikeSource: null, ...args.data } as Swipe;
    swipes.push(row);
    return Promise.resolve(row);
  }) as never);
  prisma.swipe.delete.mockImplementation(((args: { where: { id: string } }) => {
    const row = swipes.find((s) => s.id === args.where.id);
    swipes = swipes.filter((s) => s.id !== args.where.id);
    return Promise.resolve(row);
  }) as never);
  prisma.swipe.findMany.mockImplementation(((args: {
    where: { swiperId: string; targetId: { in: string[] } };
  }) =>
    Promise.resolve(
      swipes
        .filter((s) => s.swiperId === args.where.swiperId && args.where.targetId.in.includes(s.targetId))
        .map((s) => ({ targetId: s.targetId })),
    )) as never);
  prisma.swipeRewind.findFirst.mockImplementation(((args: { where: { swiperId: string } }) => {
    const rows = rewinds
      .filter((r) => r.swiperId === args.where.swiperId)
      .sort((a, b) => b.undoneAt.getTime() - a.undoneAt.getTime());
    return Promise.resolve(rows[0] ? { undoneAt: rows[0].undoneAt } : null);
  }) as never);
  prisma.swipeRewind.create.mockImplementation(((args: { data: Partial<SwipeRewind> }) => {
    const row = { id: uuid(), undoneAt: new Date(), ...args.data } as SwipeRewind;
    rewinds.push(row);
    return Promise.resolve(row);
  }) as never);
  prisma.photo.count.mockImplementation(((args: { where: { userId: string } }) =>
    Promise.resolve(photos.get(args.where.userId) ?? 0)) as never);
  prisma.$executeRaw.mockResolvedValue(0 as never);

  return {
    users,
    rewinds,
    get swipes() {
      return swipes;
    },
    addUser(o: Partial<User> = {}, approvedPhotos = 2) {
      const user = buildUser(o);
      users.set(user.id, user);
      photos.set(user.id, approvedPhotos);
      return user;
    },
    addSwipe(o: Partial<Swipe> & Pick<Swipe, 'swiperId' | 'targetId'>) {
      const row = {
        id: uuid(),
        action: SwipeAction.LIKE,
        createdAt: new Date(),
        isPriority: false,
        superLikeSource: null,
        ...o,
      } as Swipe;
      swipes.push(row);
      return row;
    },
  };
}

describe('SwipesService', () => {
  let service: SwipesService;
  let rewinds: SwipeRewindService;
  let sent: SentLikesService;
  let limits: SwipeLimitsService;
  let prisma: PrismaMock;
  let store: ReturnType<typeof seedStore>;
  let events: ReturnType<typeof createEventsSpy>;
  let redis: RedisService;
  let allowance: SwipeAllowanceService;
  let tier: SubscriptionTier;
  let blocked: Set<string>;
  let match: SwipeMatchRef | null;
  let existingMatch: SwipeMatchRef | null;
  const matcher = {
    onPositiveSwipe: jest.fn(async () => match),
    matchBetween: jest.fn(async () => existingMatch),
    afterCommit: jest.fn(async () => undefined),
  };
  const guard = { consume: jest.fn(async (): Promise<Date | null> => null) };
  const balances = {
    balance: jest.fn(async () => 0),
    spend: jest.fn(async () => false),
    restore: jest.fn(async () => undefined),
  };
  const profiles = {
    publicProfiles: jest.fn(
      async (_viewerId: string, _ids: string[]): Promise<Map<string, unknown>> => new Map(),
    ),
  };
  let me: User;
  let target: User;

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    store = seedStore(prisma);
    events = createEventsSpy();
    redis = createRedisServiceFake();
    // ioredis-mock instances share one store.
    await redis.getClient().flushall();
    tier = SubscriptionTier.FREE;
    blocked = new Set();
    match = null;
    existingMatch = null;
    guard.consume.mockResolvedValue(null);
    balances.spend.mockResolvedValue(false);
    const entitlements = {
      planOf: jest.fn(async () => tier),
      has: jest.fn(async (_: string, f: PaidFeature) => TIER_ENTITLEMENTS[tier].includes(f)),
      quota: jest.fn(async (_: string, k: QuotaKind) => TIER_QUOTAS[tier][k]),
    };
    const module = await createTestingModule(
      [SwipesService, SwipeLimitsService, SwipeRewindService, SentLikesService, SwipeAllowanceService],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: EventEmitter2, useValue: events },
        {
          token: BLOCK_CHECKER,
          useValue: {
            blockedAmong: jest.fn(
              async (_: string, ids: string[]) => new Set(ids.filter((id) => blocked.has(id))),
            ),
          },
        },
        { token: SWIPE_MATCHER, useValue: matcher },
        { token: SWIPE_GUARD, useValue: guard },
        { token: ENTITLEMENT_SERVICE, useValue: entitlements },
        { token: BalanceService, useValue: balances },
        { token: ProfilesService, useValue: profiles },
      ],
    );
    service = module.get(SwipesService);
    rewinds = module.get(SwipeRewindService);
    sent = module.get(SentLikesService);
    limits = module.get(SwipeLimitsService);
    allowance = module.get(SwipeAllowanceService);
    me = store.addUser({ gender: 'MAN', interestedIn: ['WOMAN'] });
    target = store.addUser();
  });

  afterEach(useRealClock);

  describe('who can swipe (DIS-1, DIS-24)', () => {
    it.each([
      ['ONBOARDING', SwipeErrorCode.ONBOARDING_REQUIRED],
      ['PAUSED', SwipeErrorCode.PROFILE_PAUSED],
      ['SUSPENDED', SwipeErrorCode.NOT_FOUND],
      ['DELETED', SwipeErrorCode.NOT_FOUND],
    ])('DIS-1: a %s swiper is refused with %s', async (status, code) => {
      store.users.set(me.id, { ...me, status } as User);
      expect((await refusal(service.swipe(me.id, target.id, SwipeAction.LIKE))).code).toBe(code);
    });

    it('DIS-1: a paused member cannot rewind (PROFILE_PAUSED)', async () => {
      store.users.set(me.id, { ...me, status: 'PAUSED' } as User);
      expect((await refusal(rewinds.rewind(me.id))).code).toBe(SwipeErrorCode.PROFILE_PAUSED);
    });

    it('DIS-24: a swiper without a stored location gets LOCATION_REQUIRED', async () => {
      store.users.set(me.id, { ...me, lat: null, lng: null } as User);
      expect((await refusal(service.swipe(me.id, target.id, SwipeAction.LIKE))).code).toBe(
        SwipeErrorCode.LOCATION_REQUIRED,
      );
    });

    it('an unknown swiper is NOT_FOUND', async () => {
      expect((await refusal(service.swipe(uuid(), target.id, SwipeAction.LIKE))).code).toBe(
        SwipeErrorCode.NOT_FOUND,
      );
    });
  });

  describe('target (DIS-26, P3.4)', () => {
    it('DIS-3: swiping yourself is NOT_FOUND', async () => {
      expect((await refusal(service.swipe(me.id, me.id, SwipeAction.LIKE))).code).toBe(
        SwipeErrorCode.NOT_FOUND,
      );
    });

    it.each([
      ['unknown', () => uuid()],
      ['paused', () => store.addUser({ status: 'PAUSED' }).id],
      ['not onboarded', () => store.addUser({ onboardingCompletedAt: null }).id],
      ['without a location', () => store.addUser({ lat: null, lng: null }).id],
      ['with one approved photo', () => store.addUser({}, 1).id],
    ])('DIS-26: a target that is %s is NOT_FOUND and nothing is stored', async (_, makeId) => {
      const id = makeId();
      expect((await refusal(service.swipe(me.id, id, SwipeAction.LIKE))).code).toBe(SwipeErrorCode.NOT_FOUND);
      expect(store.swipes).toHaveLength(0);
    });

    it('P2.1: a blocked pair is NOT_FOUND', async () => {
      blocked.add(target.id);
      expect((await refusal(service.swipe(me.id, target.id, SwipeAction.PASS))).code).toBe(
        SwipeErrorCode.NOT_FOUND,
      );
    });

    it('DIS-26: someone in my likes-you list can be swiped even without deck photos', async () => {
      const liker = store.addUser({ lat: null, lng: null }, 0);
      store.addSwipe({ swiperId: liker.id, targetId: me.id });
      const out = await service.swipe(me.id, liker.id, SwipeAction.PASS);
      expect(out.swipe.action).toBe(SwipeAction.PASS);
    });
  });

  describe('swipe (DIS-25..29)', () => {
    it('DIS-28: stores the swipe and returns { swipe, match: null, limits }', async () => {
      const out = await service.swipe(me.id, target.id, SwipeAction.LIKE);
      expect(out.swipe).toEqual({
        id: expect.any(String),
        targetId: target.id,
        action: SwipeAction.LIKE,
        createdAt: new Date(),
      });
      expect(out.match).toBeNull();
      expect(out.limits.likesRemaining).toBe(49);
      expect(store.swipes).toHaveLength(1);
    });

    it('DIS-27: the same action again returns the original result and uses no allowance', async () => {
      const first = await service.swipe(me.id, target.id, SwipeAction.LIKE);
      const again = await service.swipe(me.id, target.id, SwipeAction.LIKE);
      expect(again.swipe).toEqual(first.swipe);
      expect(again.limits.likesRemaining).toBe(49);
      expect(store.swipes).toHaveLength(1);
      expect(events.named(SWIPE_EVENTS.liked)).toHaveLength(1);
    });

    it('DIS-27: a different action on a swiped target is ALREADY_SWIPED with the stored action', async () => {
      await service.swipe(me.id, target.id, SwipeAction.PASS);
      const body = await refusal(service.swipe(me.id, target.id, SwipeAction.LIKE));
      expect(body).toMatchObject({ code: SwipeErrorCode.ALREADY_SWIPED, action: SwipeAction.PASS });
    });

    it('DIS-27: a replayed like returns the match it made', async () => {
      store.addSwipe({ swiperId: me.id, targetId: target.id });
      existingMatch = { matchId: 'm1', createdAt: new Date() };
      const out = await service.swipe(me.id, target.id, SwipeAction.LIKE);
      expect(out.match).toEqual(existingMatch);
    });

    it('DIS-27: a concurrent identical request that won the insert is replayed, and the allowance is refunded', async () => {
      prisma.$transaction.mockImplementationOnce(async () => {
        store.addSwipe({ swiperId: me.id, targetId: target.id });
        throw Object.assign(new Error('unique'), { code: 'P2002' });
      });
      const out = await service.swipe(me.id, target.id, SwipeAction.LIKE);
      expect(out.swipe.targetId).toBe(target.id);
      expect((await allowance.likeWindow(me.id)).used).toBe(0);
    });

    it('DIS-37: a failed insert gives the allowance back and rethrows', async () => {
      prisma.$transaction.mockRejectedValueOnce(new Error('db down'));
      await expect(service.swipe(me.id, target.id, SwipeAction.LIKE)).rejects.toThrow('db down');
      expect((await allowance.likeWindow(me.id)).used).toBe(0);
    });

    it('MAT-1, DIS-28: a like that completes a pair returns the match and runs the after-commit hook', async () => {
      match = { matchId: 'm1', createdAt: new Date() };
      const out = await service.swipe(me.id, target.id, SwipeAction.LIKE);
      expect(out.match).toEqual(match);
      expect(matcher.afterCommit).toHaveBeenCalledWith(match);
      expect(events.named(SWIPE_EVENTS.liked)[0]!.payload).toMatchObject({
        matchId: 'm1',
        swiperId: me.id,
        targetId: target.id,
      });
    });

    it('DIS-29: a pass never asks for a match and emits nothing', async () => {
      await service.swipe(me.id, target.id, SwipeAction.PASS);
      expect(matcher.onPositiveSwipe).not.toHaveBeenCalled();
      expect(events.emitted).toHaveLength(0);
    });

    it('DIS-60: a super like emits swipes.superLiked', async () => {
      await service.swipe(me.id, target.id, SwipeAction.SUPER_LIKE);
      expect(events.named(SWIPE_EVENTS.superLiked)).toHaveLength(1);
      expect(events.named(SWIPE_EVENTS.liked)).toHaveLength(0);
    });

    it('SUB-39: a Platinum like is stored as priority', async () => {
      tier = SubscriptionTier.PLATINUM;
      await service.swipe(me.id, target.id, SwipeAction.LIKE);
      expect(store.swipes[0]!.isPriority).toBe(true);
    });
  });

  describe('free like limit (DIS-30..35)', () => {
    async function likeMany(n: number) {
      for (let i = 0; i < n; i++) await service.swipe(me.id, store.addUser().id, SwipeAction.LIKE);
    }

    it('DIS-31: the 51st like in 12 h is LIKE_LIMIT_REACHED with resetsAt = oldest like + 12 h, and nothing is stored', async () => {
      const start = new Date();
      await likeMany(50);
      const body = await refusal(service.swipe(me.id, target.id, SwipeAction.LIKE));
      expect(body.code).toBe(SwipeErrorCode.LIKE_LIMIT_REACHED);
      expect(body.resetsAt).toEqual(new Date(start.getTime() + 12 * HOUR_MS));
      expect(store.swipes).toHaveLength(50);
    });

    it('DIS-30: passes do not count toward the like limit', async () => {
      await likeMany(50);
      const out = await service.swipe(me.id, target.id, SwipeAction.PASS);
      expect(out.limits.likesRemaining).toBe(0);
    });

    it('DIS-30: super likes do not count toward the like limit', async () => {
      await service.swipe(me.id, target.id, SwipeAction.SUPER_LIKE);
      expect((await limits.swipeLimits(me.id)).likesRemaining).toBe(50);
    });

    it('DIS-31: the window rolls: a like frees up 12 h after it was sent', async () => {
      const clock = useFixedClock();
      await likeMany(50);
      clock.advance(12 * HOUR_MS + 1);
      await expect(service.swipe(me.id, target.id, SwipeAction.LIKE)).resolves.toBeDefined();
    });

    it('DIS-32: likesResetAt is null at the full allowance and the oldest expiry after a like', async () => {
      expect(await limits.swipeLimits(me.id)).toMatchObject({ likesRemaining: 50, likesResetAt: null });
      const at = new Date();
      await service.swipe(me.id, target.id, SwipeAction.LIKE);
      expect(await limits.swipeLimits(me.id)).toMatchObject({
        likesRemaining: 49,
        likesResetAt: new Date(at.getTime() + 12 * HOUR_MS),
      });
    });

    it('DIS-32: paid tiers have likesRemaining and likesResetAt null', async () => {
      tier = SubscriptionTier.GOLD;
      await service.swipe(me.id, target.id, SwipeAction.LIKE);
      expect(await limits.swipeLimits(me.id)).toMatchObject({ likesRemaining: null, likesResetAt: null });
    });

    it('DIS-34: a like that creates a match counts like any other', async () => {
      match = { matchId: 'm1', createdAt: new Date() };
      const out = await service.swipe(me.id, target.id, SwipeAction.LIKE);
      expect(out.limits.likesRemaining).toBe(49);
    });

    it('DIS-37: likes are recorded for paid tiers too, so a lapsed plan falls back with them counted', async () => {
      tier = SubscriptionTier.GOLD;
      await likeMany(3);
      tier = SubscriptionTier.FREE;
      expect((await limits.swipeLimits(me.id)).likesRemaining).toBe(47);
    });
  });

  describe('rate limits (DIS-33, SAF-24)', () => {
    it('SAF-24: the swipe guard refuses first with RATE_LIMITED, resetsAt and retryAfterSeconds', async () => {
      const until = new Date(Date.now() + 30_500);
      guard.consume.mockResolvedValueOnce(until);
      const body = await refusal(service.swipe(me.id, target.id, SwipeAction.PASS));
      expect(body).toMatchObject({
        code: SwipeErrorCode.RATE_LIMITED,
        resetsAt: until,
        retryAfterSeconds: 31,
      });
      expect(store.swipes).toHaveLength(0);
    });

    it('DIS-33: the anti-bot cap of 1,000 sends per 24 h refuses with RATE_LIMITED even for unlimited tiers', async () => {
      tier = SubscriptionTier.GOLD;
      const client = redis.getClient();
      const now = Date.now();
      const args: (string | number)[] = [];
      for (let i = 0; i < 1000; i++) args.push(now - 1000, `t${i}`);
      await client.zadd(`swipes:sends:${me.id}`, ...args);
      const body = await refusal(service.swipe(me.id, target.id, SwipeAction.LIKE));
      expect(body.code).toBe(SwipeErrorCode.RATE_LIMITED);
      expect(body.resetsAt).toEqual(new Date(now - 1000 + 24 * HOUR_MS));
    });

    it('DIS-33: a refused like gives the anti-bot slot back', async () => {
      for (let i = 0; i < 50; i++) await service.swipe(me.id, store.addUser().id, SwipeAction.LIKE);
      await refusal(service.swipe(me.id, target.id, SwipeAction.LIKE));
      expect(await redis.getClient().zscore(`swipes:sends:${me.id}`, target.id)).toBeNull();
    });
  });

  describe('super likes (DIS-40..43, SUB-44)', () => {
    it('DIS-41: past the daily quota (and no pack) is SUPER_LIKE_LIMIT_REACHED with resetsAt = next local midnight', async () => {
      await service.swipe(me.id, target.id, SwipeAction.SUPER_LIKE);
      const other = store.addUser();
      const body = await refusal(service.swipe(me.id, other.id, SwipeAction.SUPER_LIKE));
      expect(body.code).toBe(SwipeErrorCode.SUPER_LIKE_LIMIT_REACHED);
      // TEST_NOW is 16:00 in Ho Chi Minh (UTC+7): next midnight is 17:00 UTC.
      expect(body.resetsAt).toEqual(new Date('2026-03-15T17:00:00.000Z'));
      expect(await redis.getClient().zscore(`swipes:sends:${me.id}`, other.id)).toBeNull();
    });

    it('SUB-44: after the plan allowance a purchased super like is spent and stored as PACK', async () => {
      await service.swipe(me.id, target.id, SwipeAction.SUPER_LIKE);
      balances.spend.mockResolvedValueOnce(true);
      const other = store.addUser();
      await service.swipe(me.id, other.id, SwipeAction.SUPER_LIKE);
      expect(balances.spend).toHaveBeenCalledWith(me.id, ConsumableKind.SUPER_LIKES, other.id);
      expect(store.swipes.find((s) => s.targetId === other.id)!.superLikeSource).toBe(SuperLikeSource.PACK);
    });

    it('DIS-40: the allowance is per local day and resets at local midnight', async () => {
      const clock = useFixedClock();
      await service.swipe(me.id, target.id, SwipeAction.SUPER_LIKE);
      expect((await limits.swipeLimits(me.id)).superLikesRemaining).toBe(0);
      clock.set('2026-03-15T17:00:01.000Z');
      expect((await limits.swipeLimits(me.id)).superLikesRemaining).toBe(1);
    });

    it('DIS-43: a super like on someone who liked me still uses one super like', async () => {
      match = { matchId: 'm1', createdAt: new Date() };
      const out = await service.swipe(me.id, target.id, SwipeAction.SUPER_LIKE);
      expect(out.match).toEqual(match);
      expect(out.limits.superLikesRemaining).toBe(0);
    });
  });

  describe('Redis down (DIS-38)', () => {
    beforeEach(() => {
      jest.spyOn(redis, 'getClient').mockImplementation(() => {
        throw new Error('ECONNREFUSED');
      });
    });

    it('DIS-38: a like fails closed with TEMPORARILY_UNAVAILABLE and nothing is stored', async () => {
      expect((await refusal(service.swipe(me.id, target.id, SwipeAction.LIKE))).code).toBe(
        SwipeErrorCode.TEMPORARILY_UNAVAILABLE,
      );
      expect(store.swipes).toHaveLength(0);
    });

    it('DIS-38: swipeLimits returns TEMPORARILY_UNAVAILABLE', async () => {
      expect((await refusal(limits.swipeLimits(me.id))).code).toBe(SwipeErrorCode.TEMPORARILY_UNAVAILABLE);
    });

    it('DIS-38: a pass needs no allowance and keeps working', async () => {
      const out = await service.swipe(me.id, target.id, SwipeAction.PASS);
      expect(out.swipe.action).toBe(SwipeAction.PASS);
      expect(store.swipes).toHaveLength(1);
    });

    it('DIS-38: a rewind still succeeds when its refund cannot reach Redis', async () => {
      tier = SubscriptionTier.PLUS;
      store.addSwipe({ swiperId: me.id, targetId: target.id, action: SwipeAction.LIKE });
      const out = await rewinds.rewind(me.id);
      expect(out.swipe.targetId).toBe(target.id);
      expect(store.swipes).toHaveLength(0);
    });
  });

  describe('rewind (DIS-50..55)', () => {
    beforeEach(() => {
      tier = SubscriptionTier.PLUS;
    });

    it('DIS-51: a free member gets ENTITLEMENT_REQUIRED', async () => {
      tier = SubscriptionTier.FREE;
      expect(await refusal(rewinds.rewind(me.id))).toMatchObject({
        code: SwipeErrorCode.ENTITLEMENT_REQUIRED,
        entitlement: PaidFeature.REWIND,
      });
    });

    it('DIS-52: nothing to rewind is REWIND_NOT_ALLOWED', async () => {
      expect((await refusal(rewinds.rewind(me.id))).code).toBe(SwipeErrorCode.REWIND_NOT_ALLOWED);
    });

    it('DIS-50: moves the last swipe to swipe_rewinds and the card can be swiped again', async () => {
      await service.swipe(me.id, target.id, SwipeAction.PASS);
      const out = await rewinds.rewind(me.id);
      expect(out.swipe).toMatchObject({ targetId: target.id, action: SwipeAction.PASS });
      expect(store.swipes).toHaveLength(0);
      expect(store.rewinds[0]).toMatchObject({
        swiperId: me.id,
        targetId: target.id,
        action: SwipeAction.PASS,
      });
      await expect(service.swipe(me.id, target.id, SwipeAction.LIKE)).resolves.toBeDefined();
    });

    it('DIS-50: undoes only the most recent swipe', async () => {
      const clock = useFixedClock();
      await service.swipe(me.id, target.id, SwipeAction.PASS);
      clock.advance(1000);
      const second = store.addUser();
      await service.swipe(me.id, second.id, SwipeAction.PASS);
      expect((await rewinds.rewind(me.id)).swipe.targetId).toBe(second.id);
    });

    it('DIS-52: one level only: the swipe before a rewind cannot be rewound, a new swipe can', async () => {
      const clock = useFixedClock();
      await service.swipe(me.id, target.id, SwipeAction.PASS);
      clock.advance(1000);
      await service.swipe(me.id, store.addUser().id, SwipeAction.PASS);
      clock.advance(1000);
      await rewinds.rewind(me.id);
      expect((await refusal(rewinds.rewind(me.id))).code).toBe(SwipeErrorCode.REWIND_NOT_ALLOWED);
      expect((await limits.swipeLimits(me.id)).canRewind).toBe(false);
      clock.advance(1000);
      await service.swipe(me.id, store.addUser().id, SwipeAction.PASS);
      expect((await limits.swipeLimits(me.id)).canRewind).toBe(true);
    });

    it('DIS-53: a swipe that created a match is REWIND_NOT_ALLOWED', async () => {
      await service.swipe(me.id, target.id, SwipeAction.LIKE);
      existingMatch = { matchId: 'm1', createdAt: new Date() };
      expect((await refusal(rewinds.rewind(me.id))).code).toBe(SwipeErrorCode.REWIND_NOT_ALLOWED);
      expect(store.swipes).toHaveLength(1);
    });

    it('DIS-35, DIS-54: rewinding a like gives the like back and emits swipes.rewound', async () => {
      tier = SubscriptionTier.FREE;
      await service.swipe(me.id, target.id, SwipeAction.LIKE);
      tier = SubscriptionTier.PLUS;
      await rewinds.rewind(me.id);
      tier = SubscriptionTier.FREE;
      expect((await limits.swipeLimits(me.id)).likesRemaining).toBe(50);
      expect(events.named(SWIPE_EVENTS.rewound)).toHaveLength(1);
      expect(await redis.getClient().zscore(`swipes:sends:${me.id}`, target.id)).toBeNull();
    });

    it('DIS-54: rewinding a plan super like gives one back for the current day', async () => {
      await service.swipe(me.id, target.id, SwipeAction.SUPER_LIKE);
      expect((await limits.swipeLimits(me.id)).superLikesRemaining).toBe(4);
      const out = await rewinds.rewind(me.id);
      expect(out.limits.superLikesRemaining).toBe(5);
    });

    it('SUB-45: rewinding a pack super like restores the balance', async () => {
      store.addSwipe({
        swiperId: me.id,
        targetId: target.id,
        action: SwipeAction.SUPER_LIKE,
        superLikeSource: SuperLikeSource.PACK,
      });
      await rewinds.rewind(me.id);
      expect(balances.restore).toHaveBeenCalledWith(me.id, ConsumableKind.SUPER_LIKES, target.id);
    });

    it('DIS-29: rewinding a pass emits nothing', async () => {
      await service.swipe(me.id, target.id, SwipeAction.PASS);
      await rewinds.rewind(me.id);
      expect(events.emitted).toHaveLength(0);
    });

    it('DIS-38: a refund that cannot reach Redis is dropped; the rewind still succeeds', async () => {
      await service.swipe(me.id, target.id, SwipeAction.LIKE);
      jest.spyOn(allowance, 'refundLike').mockResolvedValueOnce(null);
      const spy = jest.spyOn(redis.getClient(), 'zrem').mockRejectedValue(new Error('down'));
      await expect(allowance.refundSend(me.id, target.id)).resolves.toBeNull();
      spy.mockRestore();
      await expect(rewinds.rewind(me.id)).resolves.toBeDefined();
    });
  });

  describe('swipeLimits (DIS-36)', () => {
    it('DIS-36: free member: 50 likes, 1 super like, next local midnight, no rewind', async () => {
      expect(await limits.swipeLimits(me.id)).toEqual({
        likesRemaining: 50,
        likesResetAt: null,
        superLikesRemaining: 1,
        superLikesResetAt: new Date('2026-03-15T17:00:00.000Z'),
        superLikesBalance: 0,
        canRewind: false,
      });
    });
  });

  describe('sentLikes (SUB-40)', () => {
    it('SUB-40: without SENT_LIKES it is ENTITLEMENT_REQUIRED', async () => {
      tier = SubscriptionTier.GOLD;
      expect(await refusal(sent.sentLikes(me.id))).toMatchObject({
        code: SwipeErrorCode.ENTITLEMENT_REQUIRED,
        entitlement: PaidFeature.SENT_LIKES,
      });
    });

    it('SUB-40: lists unanswered likes newest first, drops blocked members, pages by cursor', async () => {
      tier = SubscriptionTier.PLATINUM;
      const [a, b, c] = [uuid(), uuid(), uuid()];
      const t = (min: number) => new Date(Date.now() - min * 60_000);
      prisma.$queryRaw.mockResolvedValue([
        { target_id: a, action: 'SUPER_LIKE', created_at: t(1) },
        { target_id: b, action: 'LIKE', created_at: t(2) },
        { target_id: c, action: 'LIKE', created_at: t(3) },
      ] as never);
      blocked.add(b);
      profiles.publicProfiles.mockImplementation(
        async (_: string, ids: string[]) => new Map(ids.map((id) => [id, { userId: id }])),
      );
      const page1 = await sent.sentLikes(me.id, 1);
      expect(page1.data).toEqual([{ profile: { userId: a }, isSuperLike: true, likedAt: t(1) }]);
      expect(page1.pageInfo.hasNextPage).toBe(true);
      const page2 = await sent.sentLikes(me.id, 1, page1.pageInfo.endCursor);
      expect(page2.data.map((d) => d.profile.userId)).toEqual([c]);
      expect(page2.pageInfo.hasNextPage).toBe(false);
    });
  });

  describe('swipedAmong (DIS-3)', () => {
    it('returns the swiped subset in one query, and nothing for an empty batch', async () => {
      store.addSwipe({ swiperId: me.id, targetId: target.id, action: SwipeAction.PASS });
      expect(await service.swipedAmong(me.id, [])).toEqual(new Set());
      expect(await service.swipedAmong(me.id, [target.id, uuid()])).toEqual(new Set([target.id]));
    });
  });

  describe('onPurged (ACC-61)', () => {
    it('deletes swipes and rewinds sent and received', async () => {
      await service.onPurged({ userId: me.id } as never);
      expect(prisma.swipe.deleteMany).toHaveBeenCalledWith({
        where: { OR: [{ swiperId: me.id }, { targetId: me.id }] },
      });
      expect(prisma.swipeRewind.deleteMany).toHaveBeenCalledWith({
        where: { OR: [{ swiperId: me.id }, { targetId: me.id }] },
      });
    });

    it('logs and swallows a failure', async () => {
      prisma.$transaction.mockRejectedValueOnce(new Error('db'));
      await expect(service.onPurged({ userId: me.id } as never)).resolves.toBeUndefined();
    });
  });
});
