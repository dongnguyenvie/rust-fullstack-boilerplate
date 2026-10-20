import { EntitlementSource, SubscriptionErrorCode, SubscriptionTier } from '@repo/core';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import {
  createPrismaMock,
  createTestingModule,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  type PrismaMock,
} from '@test/index';
import { SubscriptionEntitlementService } from '../entitlements';
import { CodeAttemptsService } from '../services/code-attempts.service';
import { EntitlementGrantsService } from '../services/entitlement-grants.service';
import { SubscriptionError } from '../subscriptions.errors';
import { PromoCodesService } from './promo-codes.service';

const USER = 'user-1';
const ADMIN = 'admin-1';
const META = { ip: '1.2.3.4', userAgent: 'jest' };
const p2002 = () => new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' });

function promoRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'promo-1',
    code: 'SUMMER26',
    plan: SubscriptionTier.GOLD,
    durationDays: 30,
    maxRedemptions: 100,
    redeemedCount: 3,
    expiresAt: new Date(TEST_NOW.getTime() + 86_400_000),
    isActive: true,
    note: null,
    createdById: ADMIN,
    createdAt: new Date('2026-03-01T00:00:00.000Z'),
    ...overrides,
  };
}

describe('PromoCodesService', () => {
  let service: PromoCodesService;
  let prisma: PrismaMock;
  let attempts: { guard: jest.Mock };
  let grants: { grant: jest.Mock; announce: jest.Mock };
  let entitlements: { planFromDatabase: jest.Mock };
  let audit: { record: jest.Mock };
  const before = { tier: SubscriptionTier.FREE };

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    attempts = { guard: jest.fn((_userId: string, attempt: () => Promise<unknown>) => attempt()) };
    grants = { grant: jest.fn().mockResolvedValue('ent-1'), announce: jest.fn() };
    entitlements = { planFromDatabase: jest.fn().mockResolvedValue(before) };
    audit = { record: jest.fn() };
    prisma.promoCode.findUnique.mockResolvedValue(promoRow() as never);
    prisma.promoCode.updateMany.mockResolvedValue({ count: 1 });
    const module = await createTestingModule(
      [PromoCodesService],
      [
        { token: PrismaService, useValue: prisma },
        { token: CodeAttemptsService, useValue: attempts },
        { token: EntitlementGrantsService, useValue: grants },
        { token: SubscriptionEntitlementService, useValue: entitlements },
        { token: AdminAuditService, useValue: audit },
      ],
    );
    service = module.get(PromoCodesService);
  });

  afterEach(useRealClock);

  describe('redeem', () => {
    it('SUB-29: grants the plan for durationDays as a PROMO entitlement and counts the redemption', async () => {
      await service.redeem(USER, '  summer26 ');
      expect(attempts.guard).toHaveBeenCalledWith(USER, expect.any(Function));
      expect(prisma.promoCode.findUnique).toHaveBeenCalledWith({ where: { code: 'SUMMER26' } });
      expect(prisma.promoCode.updateMany).toHaveBeenCalledWith({
        where: { id: 'promo-1', isActive: true, redeemedCount: { lt: 100 } },
        data: { redeemedCount: { increment: 1 } },
      });
      expect(grants.grant).toHaveBeenCalledWith(
        USER,
        SubscriptionTier.GOLD,
        30,
        EntitlementSource.PROMO,
        prisma,
      );
      expect(prisma.promoRedemption.create).toHaveBeenCalledWith({
        data: { promoCodeId: 'promo-1', userId: USER, entitlementId: 'ent-1' },
      });
      expect(grants.announce).toHaveBeenCalledWith(USER, before);
    });

    it('SUB-28: a code without a redemption cap or expiry is redeemable, without the cap condition', async () => {
      prisma.promoCode.findUnique.mockResolvedValue(
        promoRow({ maxRedemptions: null, expiresAt: null, redeemedCount: 5000 }) as never,
      );
      await service.redeem(USER, 'SUMMER26');
      expect(prisma.promoCode.updateMany.mock.calls[0]![0]!.where).toEqual({ id: 'promo-1', isActive: true });
    });

    it.each([
      ['unknown', null],
      ['inactive', promoRow({ isActive: false })],
      ['expired', promoRow({ expiresAt: TEST_NOW })],
      ['used up', promoRow({ maxRedemptions: 3, redeemedCount: 3 })],
    ])('SUB-29: an %s code is PROMO_CODE_INVALID', async (_label, row) => {
      prisma.promoCode.findUnique.mockResolvedValue(row as never);
      await expect(service.redeem(USER, 'SUMMER26')).rejects.toMatchObject({
        code: SubscriptionErrorCode.PROMO_CODE_INVALID,
      });
      expect(grants.grant).not.toHaveBeenCalled();
    });

    it('SUB-28: the last redemption lost to a concurrent one is PROMO_CODE_INVALID and grants nothing', async () => {
      prisma.promoCode.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.redeem(USER, 'SUMMER26')).rejects.toMatchObject({
        code: SubscriptionErrorCode.PROMO_CODE_INVALID,
      });
      expect(grants.grant).not.toHaveBeenCalled();
      expect(grants.announce).not.toHaveBeenCalled();
    });

    it('SUB-29: a member redeeming the same code twice (P2002) is PROMO_CODE_ALREADY_REDEEMED', async () => {
      prisma.promoRedemption.create.mockRejectedValue(p2002());
      await expect(service.redeem(USER, 'SUMMER26')).rejects.toMatchObject({
        code: SubscriptionErrorCode.PROMO_CODE_ALREADY_REDEEMED,
      });
      expect(grants.announce).not.toHaveBeenCalled();
    });

    it('SUB-29: any other failure propagates', async () => {
      grants.grant.mockRejectedValue(new Error('db down'));
      await expect(service.redeem(USER, 'SUMMER26')).rejects.toThrow('db down');
    });

    it('SUB-29: TOO_MANY_ATTEMPTS from the guard stops the redemption', async () => {
      attempts.guard.mockRejectedValue(
        new SubscriptionError(SubscriptionErrorCode.TOO_MANY_ATTEMPTS, { retryAfterSeconds: 60 }),
      );
      await expect(service.redeem(USER, 'SUMMER26')).rejects.toMatchObject({
        code: SubscriptionErrorCode.TOO_MANY_ATTEMPTS,
      });
      expect(prisma.promoCode.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('admin', () => {
    const output = {
      id: 'promo-1',
      code: 'SUMMER26',
      plan: SubscriptionTier.GOLD,
      durationDays: 30,
      maxRedemptions: 100,
      redeemedCount: 3,
      expiresAt: promoRow().expiresAt,
      active: true,
      note: null,
      createdAt: promoRow().createdAt,
    };

    it('SUB-28: lists the newest 200 codes', async () => {
      prisma.promoCode.findMany.mockResolvedValue([promoRow()] as never);
      await expect(service.list()).resolves.toEqual([output]);
      expect(prisma.promoCode.findMany).toHaveBeenCalledWith({ orderBy: { createdAt: 'desc' }, take: 200 });
    });

    it('SUB-28: creates an upper-cased code and audits it in the same transaction', async () => {
      prisma.promoCode.create.mockResolvedValue(promoRow() as never);
      const input = { code: ' summer26', plan: SubscriptionTier.GOLD, durationDays: 30, maxRedemptions: 100 };
      await expect(service.create(ADMIN, input as never, META)).resolves.toEqual(output);
      expect(prisma.promoCode.create).toHaveBeenCalledWith({
        data: {
          code: 'SUMMER26',
          plan: SubscriptionTier.GOLD,
          durationDays: 30,
          maxRedemptions: 100,
          expiresAt: null,
          note: null,
          createdById: ADMIN,
        },
      });
      expect(audit.record).toHaveBeenCalledWith(
        {
          actorId: ADMIN,
          action: AdminAuditAction.PROMO_CODE_CREATE,
          entityType: AdminAuditEntity.PROMO_CODE,
          entityId: 'promo-1',
          after: { code: 'SUMMER26', plan: SubscriptionTier.GOLD, durationDays: 30, maxRedemptions: 100 },
          actorIp: META.ip,
          userAgent: META.userAgent,
        },
        prisma,
      );
    });

    it('SUB-28: a duplicate code is PROMO_CODE_INVALID', async () => {
      prisma.promoCode.create.mockRejectedValue(p2002());
      await expect(
        service.create(
          ADMIN,
          { code: 'SUMMER26', plan: SubscriptionTier.GOLD, durationDays: 30 } as never,
          META,
        ),
      ).rejects.toMatchObject({
        code: SubscriptionErrorCode.PROMO_CODE_INVALID,
      });
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('SUB-28: any other create failure propagates', async () => {
      prisma.promoCode.create.mockRejectedValue(new Error('db down'));
      await expect(
        service.create(ADMIN, { code: 'X', plan: SubscriptionTier.GOLD, durationDays: 1 } as never, META),
      ).rejects.toThrow('db down');
    });

    it('SUB-28: activating or deactivating a code is audited', async () => {
      prisma.promoCode.update.mockResolvedValue(promoRow({ isActive: false }) as never);
      await expect(service.setActive(ADMIN, 'promo-1', false, META)).resolves.toEqual({
        ...output,
        active: false,
      });
      expect(prisma.promoCode.update).toHaveBeenCalledWith({
        where: { id: 'promo-1' },
        data: { isActive: false },
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.PROMO_CODE_SET_ACTIVE,
          entityId: 'promo-1',
          after: { active: false },
        }),
        prisma,
      );
    });
  });
});
