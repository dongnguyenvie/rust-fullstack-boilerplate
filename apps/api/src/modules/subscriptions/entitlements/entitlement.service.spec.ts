import { EntitlementStatus, PaidFeature, QuotaKind, SubscriptionTier } from '@repo/core';
import { CacheService } from '@core/cache/cache.service';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import {
  TEST_NOW,
  createPrismaMock,
  createRedisServiceFake,
  createTestingModule,
  useFixedClock,
  useRealClock,
  uuid,
  type PrismaMock,
} from '@test/index';
import { ENTITLEMENT_CACHE } from '../subscriptions.constants';
import { SubscriptionEntitlementService } from './entitlement.service';

const HOUR_MS = 3600 * 1000;

describe('SubscriptionEntitlementService (SUB-2, SUB-4, SUB-15, SUB-37)', () => {
  let service: SubscriptionEntitlementService;
  let prisma: PrismaMock;
  let cache: CacheService;
  let clock: ReturnType<typeof useFixedClock>;
  const userId = uuid();

  const rows = (...plans: Array<[SubscriptionTier, number]>) =>
    plans.map(([plan, hours]) => ({ plan, expiresAt: new Date(TEST_NOW.getTime() + hours * HOUR_MS) }));

  beforeEach(async () => {
    clock = useFixedClock();
    prisma = createPrismaMock();
    prisma.entitlement.findMany.mockResolvedValue([]);
    const redis = createRedisServiceFake();
    const module = await createTestingModule(
      [SubscriptionEntitlementService, CacheService],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
      ],
    );
    service = module.get(SubscriptionEntitlementService);
    cache = module.get(CacheService);
  });

  afterEach(() => useRealClock());

  describe('planOf', () => {
    it('SUB-4: no running entitlement is the free plan', async () => {
      await expect(service.planOf(userId)).resolves.toBe(SubscriptionTier.FREE);
      expect(prisma.entitlement.findMany).toHaveBeenCalledWith({
        where: {
          userId,
          status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.GRACE] },
          expiresAt: { gt: TEST_NOW },
        },
        select: { plan: true, expiresAt: true },
      });
    });

    it('SUB-4, SUB-37: the highest running plan wins (Platinum > Gold > Plus)', async () => {
      prisma.entitlement.findMany.mockResolvedValue(
        rows(
          [SubscriptionTier.PLUS, 10],
          [SubscriptionTier.PLATINUM, 5],
          [SubscriptionTier.GOLD, 20],
        ) as never,
      );
      await expect(service.planOf(userId)).resolves.toBe(SubscriptionTier.PLATINUM);
    });

    it('SUB-15: caches the plan for 5 minutes under the member tag', async () => {
      prisma.entitlement.findMany.mockResolvedValue(rows([SubscriptionTier.GOLD, 10]) as never);
      const set = jest.spyOn(cache, 'set');
      await service.planOf(userId);
      await service.planOf(userId);
      expect(prisma.entitlement.findMany).toHaveBeenCalledTimes(1);
      expect(set).toHaveBeenCalledWith(
        ENTITLEMENT_CACHE.key(userId),
        { plan: SubscriptionTier.GOLD, until: TEST_NOW.getTime() + 10 * HOUR_MS },
        { ttl: 300, tags: [ENTITLEMENT_CACHE.tag(userId)] },
      );
    });

    it('SUB-15: a cached plan never outlives the soonest end of any running row', async () => {
      prisma.entitlement.findMany.mockResolvedValue(
        rows([SubscriptionTier.PLUS, 1], [SubscriptionTier.GOLD, 10]) as never,
      );
      await expect(service.planOf(userId)).resolves.toBe(SubscriptionTier.GOLD);
      clock.advance(HOUR_MS);
      prisma.entitlement.findMany.mockResolvedValue(rows([SubscriptionTier.GOLD, 9]) as never);
      await expect(service.planOf(userId)).resolves.toBe(SubscriptionTier.GOLD);
      expect(prisma.entitlement.findMany).toHaveBeenCalledTimes(2);
    });

    it('SUB-15: a cached plan past its end is recomputed', async () => {
      await cache.set(ENTITLEMENT_CACHE.key(userId), {
        plan: SubscriptionTier.GOLD,
        until: TEST_NOW.getTime() - 1,
      });
      await expect(service.planOf(userId)).resolves.toBe(SubscriptionTier.FREE);
    });

    it('SUB-15: a cached free plan (no end) is served from the cache', async () => {
      await cache.set(ENTITLEMENT_CACHE.key(userId), { plan: SubscriptionTier.FREE, until: null });
      await expect(service.planOf(userId)).resolves.toBe(SubscriptionTier.FREE);
      expect(prisma.entitlement.findMany).not.toHaveBeenCalled();
    });
  });

  it('SUB-15: planFromDatabase bypasses the cache', async () => {
    await cache.set(ENTITLEMENT_CACHE.key(userId), { plan: SubscriptionTier.GOLD, until: null });
    await expect(service.planFromDatabase(userId)).resolves.toBe(SubscriptionTier.FREE);
  });

  it('SUB-15: invalidate drops the cached plan', async () => {
    prisma.entitlement.findMany.mockResolvedValue(rows([SubscriptionTier.GOLD, 10]) as never);
    await service.planOf(userId);
    await expect(service.invalidate(userId)).resolves.toBe(1);
    prisma.entitlement.findMany.mockResolvedValue([]);
    await expect(service.planOf(userId)).resolves.toBe(SubscriptionTier.FREE);
  });

  describe('has (SUB-2, SUB-3, SUB-37)', () => {
    it.each([
      [SubscriptionTier.FREE, PaidFeature.REWIND, false],
      [SubscriptionTier.PLUS, PaidFeature.REWIND, true],
      [SubscriptionTier.PLUS, PaidFeature.LIKES_YOU, false],
      [SubscriptionTier.GOLD, PaidFeature.LIKES_YOU, true],
      [SubscriptionTier.GOLD, PaidFeature.TOP_PICKS, true],
      [SubscriptionTier.GOLD, PaidFeature.PRIORITY_LIKES, false],
      [SubscriptionTier.PLATINUM, PaidFeature.PRIORITY_LIKES, true],
      [SubscriptionTier.PLATINUM, PaidFeature.SENT_LIKES, true],
      [SubscriptionTier.PLATINUM, PaidFeature.PASSPORT, true],
    ])('%s has %s: %s', async (plan, feature, expected) => {
      if (plan !== SubscriptionTier.FREE)
        prisma.entitlement.findMany.mockResolvedValue(rows([plan, 10]) as never);
      await expect(service.has(userId, feature)).resolves.toBe(expected);
    });
  });

  describe('quota (SUB-1, SUB-2, SUB-22, SUB-37)', () => {
    it.each([
      [SubscriptionTier.FREE, QuotaKind.LIKES, 50],
      [SubscriptionTier.FREE, QuotaKind.SUPER_LIKES, 1],
      [SubscriptionTier.FREE, QuotaKind.BOOSTS, 0],
      [SubscriptionTier.PLUS, QuotaKind.LIKES, null],
      [SubscriptionTier.PLUS, QuotaKind.SUPER_LIKES, 5],
      [SubscriptionTier.GOLD, QuotaKind.BOOSTS, 1],
      [SubscriptionTier.PLATINUM, QuotaKind.SUPER_LIKES, 10],
      [SubscriptionTier.PLATINUM, QuotaKind.BOOSTS, 2],
    ])('%s %s quota is %s', async (plan, kind, expected) => {
      if (plan !== SubscriptionTier.FREE)
        prisma.entitlement.findMany.mockResolvedValue(rows([plan, 10]) as never);
      await expect(service.quota(userId, kind)).resolves.toBe(expected);
    });
  });
});
