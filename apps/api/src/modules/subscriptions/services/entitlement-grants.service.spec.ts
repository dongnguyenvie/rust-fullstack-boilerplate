import { EntitlementSource, EntitlementStatus, SubscriptionTier } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import {
  TEST_NOW,
  buildSubscription,
  createPrismaMock,
  createTestingModule,
  useFixedClock,
  useRealClock,
  uuid,
  type PrismaMock,
} from '@test/index';
import { SubscriptionEntitlementService } from '../entitlements';
import { SubscriptionsService } from '../subscriptions.service';
import { EntitlementGrantsService } from './entitlement-grants.service';

const DAY_MS = 24 * 3600 * 1000;

describe('EntitlementGrantsService (SUB-29, SUB-30, SUB-34)', () => {
  let service: EntitlementGrantsService;
  let prisma: PrismaMock;
  let entitlements: { planFromDatabase: jest.Mock };
  let subscriptions: { afterChange: jest.Mock };
  const userId = uuid();

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    prisma.entitlement.create.mockResolvedValue(buildSubscription({ id: 'grant-1' }));
    entitlements = { planFromDatabase: jest.fn().mockResolvedValue(SubscriptionTier.FREE) };
    subscriptions = { afterChange: jest.fn() };
    const module = await createTestingModule(
      [EntitlementGrantsService],
      [
        { token: PrismaService, useValue: prisma },
        { token: SubscriptionEntitlementService, useValue: entitlements },
        { token: SubscriptionsService, useValue: subscriptions },
      ],
    );
    service = module.get(EntitlementGrantsService);
  });

  afterEach(() => useRealClock());

  describe('grant', () => {
    it('SUB-29: creates an active grant from now for the given days and announces it', async () => {
      await expect(service.grant(userId, SubscriptionTier.GOLD, 30, EntitlementSource.PROMO)).resolves.toBe(
        'grant-1',
      );
      expect(prisma.entitlement.create).toHaveBeenCalledWith({
        data: {
          userId,
          plan: SubscriptionTier.GOLD,
          source: EntitlementSource.PROMO,
          startsAt: TEST_NOW,
          expiresAt: new Date(TEST_NOW.getTime() + 30 * DAY_MS),
          status: EntitlementStatus.ACTIVE,
        },
      });
      expect(subscriptions.afterChange).toHaveBeenCalledWith(userId, SubscriptionTier.FREE, null, null);
    });

    it('SUB-29: inside a transaction it writes on the transaction and leaves the announcement to the caller', async () => {
      const tx = { entitlement: { create: jest.fn().mockResolvedValue({ id: 'grant-tx' }) } };
      await expect(
        service.grant(userId, SubscriptionTier.PLATINUM, 7, EntitlementSource.PROMO, tx as never),
      ).resolves.toBe('grant-tx');
      expect(tx.entitlement.create).toHaveBeenCalled();
      expect(prisma.entitlement.create).not.toHaveBeenCalled();
      expect(subscriptions.afterChange).not.toHaveBeenCalled();
    });
  });

  it('SUB-29: announce reports the change against the plan before the grant', async () => {
    await service.announce(userId, SubscriptionTier.PLUS);
    expect(subscriptions.afterChange).toHaveBeenCalledWith(userId, SubscriptionTier.PLUS, null, null);
  });

  describe('extendOrGrant (SUB-34)', () => {
    it('SUB-34: extends the running grant of the same source and plan', async () => {
      const running = buildSubscription({ id: 'run-1', userId, plan: 'PLUS', source: 'REFERRAL' });
      prisma.entitlement.findFirst.mockResolvedValue(running);
      entitlements.planFromDatabase.mockResolvedValue(SubscriptionTier.PLUS);

      await service.extendOrGrant(userId, SubscriptionTier.PLUS, 7, EntitlementSource.REFERRAL);

      expect(prisma.entitlement.findFirst).toHaveBeenCalledWith({
        where: {
          userId,
          source: EntitlementSource.REFERRAL,
          plan: SubscriptionTier.PLUS,
          status: EntitlementStatus.ACTIVE,
          expiresAt: { gt: TEST_NOW },
        },
        orderBy: { expiresAt: 'desc' },
      });
      expect(prisma.entitlement.update).toHaveBeenCalledWith({
        where: { id: 'run-1' },
        data: { expiresAt: new Date(running.expiresAt.getTime() + 7 * DAY_MS) },
      });
      expect(prisma.entitlement.create).not.toHaveBeenCalled();
      expect(subscriptions.afterChange).toHaveBeenCalledWith(userId, SubscriptionTier.PLUS, null, null);
    });

    it('SUB-34: with no running grant creates one from now', async () => {
      prisma.entitlement.findFirst.mockResolvedValue(null);
      await service.extendOrGrant(userId, SubscriptionTier.PLUS, 7, EntitlementSource.REFERRAL);
      expect(prisma.entitlement.create).toHaveBeenCalledWith({
        data: {
          userId,
          plan: SubscriptionTier.PLUS,
          source: EntitlementSource.REFERRAL,
          startsAt: TEST_NOW,
          expiresAt: new Date(TEST_NOW.getTime() + 7 * DAY_MS),
          status: EntitlementStatus.ACTIVE,
        },
      });
      expect(subscriptions.afterChange).toHaveBeenCalledWith(userId, SubscriptionTier.FREE, null, null);
    });
  });
});
