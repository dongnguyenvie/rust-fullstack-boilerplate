import { BoostSource, ConsumableKind, DiscoveryErrorCode, MemberStatus, QuotaKind } from '@repo/core';
import type { Boost } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { BalanceService } from '@modules/subscriptions/consumables/balance.service';
import { ENTITLEMENT_SERVICE } from '@modules/subscriptions/entitlements';
import {
  buildUser,
  createPrismaMock,
  createTestingModule,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  uuid,
  type PrismaMock,
} from '@test/index';
import { BoostService } from './boost.service';

const MIN = 60_000;
/** 2026-04-01 00:00 in Asia/Ho_Chi_Minh (UTC+7). */
const NEXT_MONTH_HCM = new Date('2026-03-31T17:00:00.000Z');

function buildBoost(o: Partial<Boost> = {}): Boost {
  return {
    id: uuid(),
    userId: 'u1',
    source: BoostSource.PLAN,
    period: '2026-03',
    startsAt: new Date(TEST_NOW.getTime() - 10 * MIN),
    endsAt: new Date(TEST_NOW.getTime() + 20 * MIN),
    views: 0,
    summarySeenAt: null,
    createdAt: TEST_NOW,
    ...o,
  } as Boost;
}

describe('BoostService', () => {
  let prisma: PrismaMock;
  let service: BoostService;
  let quota: number | null;
  const entitlements = { quota: jest.fn(async (_id: string, _k: QuotaKind) => quota), has: jest.fn() };
  const balances = { balance: jest.fn(async () => 0), spend: jest.fn(async () => false) };
  let running: Boost | null;
  let summary: Boost | null;

  beforeEach(async () => {
    useFixedClock();
    quota = 1;
    running = null;
    summary = null;
    prisma = createPrismaMock();
    prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'u1' }) as never);
    prisma.boost.count.mockResolvedValue(0);
    prisma.swipe.count.mockResolvedValue(0);
    prisma.boost.findFirst.mockImplementation((async (args: { where: Record<string, unknown> }) =>
      'summarySeenAt' in args.where ? summary : running) as never);
    prisma.boost.create.mockImplementation((async ({ data }: { data: Boost }) => {
      running = buildBoost(data);
      return running;
    }) as never);
    const module = await createTestingModule(
      [BoostService],
      [
        { token: PrismaService, useValue: prisma },
        { token: ENTITLEMENT_SERVICE, useValue: entitlements },
        { token: BalanceService, useValue: balances },
      ],
    );
    service = module.get(BoostService);
  });

  afterEach(useRealClock);

  describe('status', () => {
    it('DIS-100, DIS-105: a paid member has 1 Boost this month, resetting on the next local 1st', async () => {
      const status = await service.status('u1');
      expect(status).toMatchObject({
        remaining: 1,
        monthlyAllowance: 1,
        resetsAt: NEXT_MONTH_HCM,
        active: null,
        summary: null,
      });
      expect(prisma.boost.count).toHaveBeenCalledWith({
        where: { userId: 'u1', source: BoostSource.PLAN, period: '2026-03' },
      });
    });

    it('DIS-100: the period is the local month (UTC+7 is already April)', async () => {
      useFixedClock('2026-03-31T18:00:00.000Z');
      await service.status('u1');
      expect(prisma.boost.count).toHaveBeenCalledWith({
        where: expect.objectContaining({ period: '2026-04' }),
      });
    });

    it('DIS-100: Free has none and no reset date', async () => {
      quota = 0;
      expect(await service.status('u1')).toMatchObject({ remaining: 0, monthlyAllowance: 0, resetsAt: null });
    });

    it('DIS-102: remaining = allowance − plan Boosts spent this month, never below 0', async () => {
      prisma.boost.count.mockResolvedValue(3);
      expect((await service.status('u1')).remaining).toBe(0);
    });

    it('DIS-104, DIS-105: the running Boost and the undismissed summary carry views and likes in the window', async () => {
      running = buildBoost({ views: 7 });
      summary = buildBoost({
        startsAt: new Date(TEST_NOW.getTime() - 90 * MIN),
        endsAt: new Date(TEST_NOW.getTime() - 60 * MIN),
        views: 12,
      });
      prisma.swipe.count.mockResolvedValue(4);
      const status = await service.status('u1');
      expect(status.active).toMatchObject({ id: running.id, views: 7, likes: 4 });
      expect(status.summary).toMatchObject({ id: summary.id, views: 12, likes: 4 });
      expect(prisma.swipe.count).toHaveBeenCalledWith({
        where: {
          targetId: 'u1',
          action: { in: ['LIKE', 'SUPER_LIKE'] },
          createdAt: { gte: summary.startsAt, lt: summary.endsAt },
        },
      });
    });

    it('DIS-101: an onboarding member gets ONBOARDING_REQUIRED', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ status: MemberStatus.ONBOARDING }) as never);
      await expect(service.status('u1')).rejects.toMatchObject({
        code: DiscoveryErrorCode.ONBOARDING_REQUIRED,
      });
    });
  });

  describe('activate', () => {
    it('DIS-101, DIS-102: starts a 30-minute PLAN Boost in the current local month', async () => {
      const status = await service.activate('u1');
      expect(prisma.boost.create).toHaveBeenCalledWith({
        data: {
          userId: 'u1',
          source: BoostSource.PLAN,
          period: '2026-03',
          startsAt: TEST_NOW,
          endsAt: new Date(TEST_NOW.getTime() + 30 * MIN),
        },
      });
      expect(status.active).toMatchObject({
        startsAt: TEST_NOW,
        endsAt: new Date(TEST_NOW.getTime() + 30 * MIN),
      });
      expect(prisma.$executeRaw).toHaveBeenCalled();
    });

    it('DIS-101: ONBOARDING_REQUIRED first', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ status: MemberStatus.ONBOARDING }) as never);
      running = buildBoost();
      await expect(service.activate('u1')).rejects.toMatchObject({
        code: DiscoveryErrorCode.ONBOARDING_REQUIRED,
      });
    });

    it('DIS-101: an unknown member is ONBOARDING_REQUIRED', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.activate('u1')).rejects.toMatchObject({
        code: DiscoveryErrorCode.ONBOARDING_REQUIRED,
      });
    });

    it('DIS-101: PROFILE_PAUSED before BOOST_ACTIVE', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ status: MemberStatus.PAUSED }) as never);
      running = buildBoost();
      await expect(service.activate('u1')).rejects.toMatchObject({ code: DiscoveryErrorCode.PROFILE_PAUSED });
      expect(prisma.boost.create).not.toHaveBeenCalled();
    });

    it('DIS-101: BOOST_ACTIVE while one runs, even with allowance left', async () => {
      running = buildBoost();
      await expect(service.activate('u1')).rejects.toMatchObject({ code: DiscoveryErrorCode.BOOST_ACTIVE });
      expect(prisma.boost.create).not.toHaveBeenCalled();
    });

    it('DIS-101: BOOST_ACTIVE before NO_BOOSTS_LEFT', async () => {
      running = buildBoost();
      prisma.boost.count.mockResolvedValue(1);
      await expect(service.activate('u1')).rejects.toMatchObject({ code: DiscoveryErrorCode.BOOST_ACTIVE });
    });

    it('DIS-101: NO_BOOSTS_LEFT with the next reset when this month is used up', async () => {
      prisma.boost.count.mockResolvedValue(1);
      const error = await service.activate('u1').catch((e) => e);
      expect(error.code).toBe(DiscoveryErrorCode.NO_BOOSTS_LEFT);
      expect(error.getResponse()).toMatchObject({ resetsAt: NEXT_MONTH_HCM.toISOString() });
      expect(prisma.boost.create).not.toHaveBeenCalled();
    });

    it('DIS-101: NO_BOOSTS_LEFT with resetsAt null for Free', async () => {
      quota = null;
      const error = await service.activate('u1').catch((e) => e);
      expect(error.code).toBe(DiscoveryErrorCode.NO_BOOSTS_LEFT);
      expect(error.getResponse()).toMatchObject({ resetsAt: null });
    });

    it('SUB-44: spends a purchased Boost once the plan allowance is used', async () => {
      prisma.boost.count.mockResolvedValue(1);
      balances.spend.mockResolvedValueOnce(true);
      await service.activate('u1');
      expect(balances.spend).toHaveBeenCalledWith('u1', ConsumableKind.BOOSTS, '2026-03', prisma);
      expect(prisma.boost.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ source: BoostSource.PACK }),
      });
    });
  });

  describe('dismissSummary', () => {
    it("DIS-105: sets summary_seen_at only on the member's own ended, undismissed Boost", async () => {
      prisma.boost.updateMany.mockResolvedValue({ count: 1 });
      await service.dismissSummary('u1', 'b1');
      expect(prisma.boost.updateMany).toHaveBeenCalledWith({
        where: { id: 'b1', userId: 'u1', summarySeenAt: null, endsAt: { lte: TEST_NOW } },
        data: { summarySeenAt: TEST_NOW },
      });
    });

    it('DIS-105: dismissing twice (or a foreign id) is a no-op that still returns the status', async () => {
      prisma.boost.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.dismissSummary('u1', 'other')).resolves.toMatchObject({ remaining: 1 });
    });
  });

  describe('recordViews', () => {
    it("DIS-104: adds one view to each served member's running Boost", async () => {
      await service.recordViews(['a', 'b']);
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      expect(prisma.$executeRaw.mock.calls[0]).toContainEqual(['a', 'b']);
    });

    it('does nothing for an empty page', async () => {
      await service.recordViews([]);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('never fails the deck when the counter cannot be written', async () => {
      prisma.$executeRaw.mockRejectedValue(new Error('db down'));
      await expect(service.recordViews(['a'])).resolves.toBeUndefined();
    });
  });

  describe('onPurged', () => {
    it("ACC-61: deletes the member's Boosts and swallows a failure", async () => {
      await service.onPurged({ userId: 'u1' } as never);
      expect(prisma.boost.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
      prisma.boost.deleteMany.mockRejectedValue(new Error('x'));
      await expect(service.onPurged({ userId: 'u1' } as never)).resolves.toBeUndefined();
    });
  });
});
