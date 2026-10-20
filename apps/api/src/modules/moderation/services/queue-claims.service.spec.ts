import { Logger } from '@nestjs/common';
import { ModerationErrorCode, PhotoReviewStatus, QueueItemType, ReportStatus } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import {
  buildAdminAccount,
  buildModerationClaim,
  createPrismaMock,
  createTestingModule,
  type PrismaMock,
  TEST_NOW,
  useFixedClock,
  useRealClock,
} from '@test/index';
import { VerificationStatus } from '../verification.constants';
import { QueueClaimsService } from './queue-claims.service';

describe('QueueClaimsService', () => {
  let service: QueueClaimsService;
  let prisma: PrismaMock;
  const moderator = buildAdminAccount({ email: 'mod@example.test' });
  const other = buildAdminAccount({ email: 'other@example.test' });
  const itemId = '0190a000-0000-7000-8000-000000000001';

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    const module = await createTestingModule(
      [QueueClaimsService],
      [{ token: PrismaService, useValue: prisma }],
    );
    service = module.get(QueueClaimsService);
  });

  afterEach(useRealClock);

  const holdBy = (holder: typeof moderator) => {
    prisma.moderationClaim.findMany.mockResolvedValue([
      buildModerationClaim({ itemType: QueueItemType.PHOTO, itemId, moderatorId: holder.id }),
    ]);
    prisma.adminAccount.findMany.mockResolvedValue([{ id: holder.id, email: holder.email }] as never);
  };

  describe('claim', () => {
    beforeEach(() => {
      prisma.photoReview.findUnique.mockResolvedValue({ status: PhotoReviewStatus.NEEDS_REVIEW } as never);
    });

    it('MOD-12a: takes a free item for 30 minutes and names the holder by AdminAccount email (NOL-128)', async () => {
      prisma.$queryRaw.mockResolvedValue([{ item_id: itemId }]);
      holdBy(moderator);

      const claim = await service.claim(moderator.id, QueueItemType.PHOTO, itemId);

      expect(claim).toMatchObject({
        itemType: QueueItemType.PHOTO,
        itemId,
        moderatorId: moderator.id,
        moderatorName: 'mod@example.test',
        expiresAt: new Date(TEST_NOW.getTime() + 30 * 60 * 1000),
      });
      const [, , , , expiresAt] = prisma.$queryRaw.mock.calls[0]!;
      expect(expiresAt).toEqual(new Date(TEST_NOW.getTime() + 30 * 60 * 1000));
    });

    it('MOD-12a: refuses with CLAIMED and the holder while someone else holds a live claim', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      holdBy(other);

      await expect(service.claim(moderator.id, QueueItemType.PHOTO, itemId)).rejects.toMatchObject({
        code: ModerationErrorCode.CLAIMED,
        response: expect.objectContaining({
          claim: expect.objectContaining({ moderatorId: other.id, moderatorName: other.email }),
        }),
      });
    });

    it('MOD-12: only live claims count, so an expired one is free to take (the upsert takes it)', async () => {
      prisma.$queryRaw.mockResolvedValue([{ item_id: itemId }]);
      holdBy(moderator);
      await service.claim(moderator.id, QueueItemType.PHOTO, itemId);
      expect(prisma.moderationClaim.findMany).toHaveBeenCalledWith({
        where: { itemType: QueueItemType.PHOTO, itemId: { in: [itemId] }, expiresAt: { gt: TEST_NOW } },
      });
    });

    it('refuses an unknown photo with NOT_FOUND', async () => {
      prisma.photoReview.findUnique.mockResolvedValue(null);
      await expect(service.claim(moderator.id, QueueItemType.PHOTO, itemId)).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_FOUND,
      });
    });

    it('refuses a decided photo with ALREADY_RESOLVED', async () => {
      prisma.photoReview.findUnique.mockResolvedValue({ status: PhotoReviewStatus.APPROVED } as never);
      await expect(service.claim(moderator.id, QueueItemType.PHOTO, itemId)).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_RESOLVED,
      });
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('MOD-64: claims a pending verification; a decided one is ALREADY_RESOLVED, a missing one NOT_FOUND', async () => {
      prisma.$queryRaw.mockResolvedValue([{ item_id: itemId }]);
      prisma.moderationClaim.findMany.mockResolvedValue([
        buildModerationClaim({ itemType: QueueItemType.VERIFICATION, itemId, moderatorId: moderator.id }),
      ]);
      prisma.adminAccount.findMany.mockResolvedValue([{ id: moderator.id, email: moderator.email }] as never);
      prisma.verificationRequest.findUnique.mockResolvedValueOnce({
        status: VerificationStatus.PENDING,
      } as never);
      await expect(service.claim(moderator.id, QueueItemType.VERIFICATION, itemId)).resolves.toMatchObject({
        itemId,
      });

      prisma.verificationRequest.findUnique.mockResolvedValueOnce({
        status: VerificationStatus.APPROVED,
      } as never);
      await expect(service.claim(moderator.id, QueueItemType.VERIFICATION, itemId)).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_RESOLVED,
      });

      prisma.verificationRequest.findUnique.mockResolvedValueOnce(null);
      await expect(service.claim(moderator.id, QueueItemType.VERIFICATION, itemId)).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_FOUND,
      });
    });

    it('claims an open report; a closed one is ALREADY_RESOLVED, a missing one NOT_FOUND', async () => {
      prisma.$queryRaw.mockResolvedValue([{ item_id: itemId }]);
      prisma.moderationClaim.findMany.mockResolvedValue([
        buildModerationClaim({ itemType: QueueItemType.REPORT, itemId, moderatorId: moderator.id }),
      ]);
      prisma.adminAccount.findMany.mockResolvedValue([{ id: moderator.id, email: moderator.email }] as never);
      prisma.report.findUnique.mockResolvedValueOnce({ status: ReportStatus.IN_REVIEW } as never);
      await expect(service.claim(moderator.id, QueueItemType.REPORT, itemId)).resolves.toMatchObject({
        itemId,
      });

      prisma.report.findUnique.mockResolvedValueOnce({ status: ReportStatus.DISMISSED } as never);
      await expect(service.claim(moderator.id, QueueItemType.REPORT, itemId)).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_RESOLVED,
      });

      prisma.report.findUnique.mockResolvedValueOnce(null);
      await expect(service.claim(moderator.id, QueueItemType.REPORT, itemId)).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_FOUND,
      });
    });
  });

  it("MOD-12a: release drops only the caller's own claim", async () => {
    await expect(service.release(moderator.id, QueueItemType.PHOTO, itemId)).resolves.toBe(true);
    expect(prisma.moderationClaim.deleteMany).toHaveBeenCalledWith({
      where: { itemType: QueueItemType.PHOTO, itemId, moderatorId: moderator.id },
    });
  });

  describe('assertFree', () => {
    it('MOD-12a: refuses a decision on an item someone else holds with CLAIMED', async () => {
      prisma.moderationClaim.findFirst.mockResolvedValue({ itemId } as never);
      holdBy(other);
      await expect(service.assertFree(moderator.id, QueueItemType.PHOTO, [itemId])).rejects.toMatchObject({
        code: ModerationErrorCode.CLAIMED,
      });
      expect(prisma.moderationClaim.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            itemType: QueueItemType.PHOTO,
            itemId: { in: [itemId] },
            moderatorId: { not: moderator.id },
            expiresAt: { gt: TEST_NOW },
          },
        }),
      );
    });

    it('lets the decision through when no one else holds a live claim', async () => {
      prisma.moderationClaim.findFirst.mockResolvedValue(null);
      await expect(service.assertFree(moderator.id, QueueItemType.PHOTO, [itemId])).resolves.toBeUndefined();
    });

    it('does nothing for an empty list', async () => {
      await service.assertFree(moderator.id, QueueItemType.PHOTO, []);
      expect(prisma.moderationClaim.findFirst).not.toHaveBeenCalled();
    });
  });

  it('MOD-12a: a decision drops the claims on every item, whoever held them', async () => {
    await service.drop(QueueItemType.REPORT, ['a', 'b']);
    expect(prisma.moderationClaim.deleteMany).toHaveBeenCalledWith({
      where: { itemType: QueueItemType.REPORT, itemId: { in: ['a', 'b'] } },
    });
    prisma.moderationClaim.deleteMany.mockClear();
    await service.drop(QueueItemType.REPORT, []);
    expect(prisma.moderationClaim.deleteMany).not.toHaveBeenCalled();
  });

  describe('claimsFor', () => {
    it('NOL-128: names each holder by their AdminAccount email, empty when the account is gone', async () => {
      prisma.moderationClaim.findMany.mockResolvedValue([
        buildModerationClaim({ itemId: 'a', moderatorId: moderator.id }),
        buildModerationClaim({ itemId: 'b', moderatorId: 'gone' }),
      ]);
      prisma.adminAccount.findMany.mockResolvedValue([{ id: moderator.id, email: moderator.email }] as never);

      const claims = await service.claimsFor(QueueItemType.PHOTO, ['a', 'b']);

      expect(claims.get('a')?.moderatorName).toBe(moderator.email);
      expect(claims.get('b')?.moderatorName).toBe('');
    });

    it('skips the lookups for no items or no live claims', async () => {
      expect((await service.claimsFor(QueueItemType.PHOTO, [])).size).toBe(0);
      prisma.moderationClaim.findMany.mockResolvedValue([]);
      expect((await service.claimsFor(QueueItemType.PHOTO, ['a'])).size).toBe(0);
      expect(prisma.adminAccount.findMany).not.toHaveBeenCalled();
    });
  });

  describe('sweepExpired', () => {
    it('MOD-12: deletes the claims that ran out', async () => {
      await service.sweepExpired();
      expect(prisma.moderationClaim.deleteMany).toHaveBeenCalledWith({
        where: { expiresAt: { lt: TEST_NOW } },
      });
    });

    it('logs and swallows a failure', async () => {
      const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
      prisma.moderationClaim.deleteMany.mockRejectedValue(new Error('db down'));
      await expect(service.sweepExpired()).resolves.toBeUndefined();
      expect(log).toHaveBeenCalled();
    });
  });
});
