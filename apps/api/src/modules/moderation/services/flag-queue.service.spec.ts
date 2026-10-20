import { ModerationErrorCode, UserFlagType } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { SafetyService } from '@modules/safety/safety.service';
import { SafetyFlagsService } from '@modules/safety/services/safety-flags.service';
import { UserFlagResolution } from '@modules/safety/safety.constants';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import {
  buildAdminAccount,
  buildUser,
  buildUserFlag,
  createPrismaMock,
  createTestingModule,
  type PrismaMock,
  TEST_NOW,
} from '@test/index';
import { encodeOffset } from '../moderation.cursor';
import { FlagQueueService } from './flag-queue.service';

describe('FlagQueueService', () => {
  let service: FlagQueueService;
  let prisma: PrismaMock;
  const audit = { record: jest.fn() };
  const safety = { liftAutoHide: jest.fn() };
  const flags = { resolve: jest.fn() };
  const meta = { ip: '203.0.113.2', userAgent: 'jest' };
  const moderator = buildAdminAccount();
  const member = buildUser({ firstName: 'Hoa', status: 'HIDDEN' });

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module = await createTestingModule(
      [FlagQueueService],
      [
        { token: PrismaService, useValue: prisma },
        { token: AdminAuditService, useValue: audit },
        { token: SafetyService, useValue: safety },
        { token: SafetyFlagsService, useValue: flags },
      ],
    );
    service = module.get(FlagQueueService);
    prisma.user.findMany.mockResolvedValue([
      { id: member.id, firstName: member.firstName, status: member.status },
    ] as never);
  });

  describe('flagQueue (MOD-39)', () => {
    it('lists unresolved flags urgent first, then oldest, with the member name and status', async () => {
      const flag = buildUserFlag({
        userId: member.id,
        type: UserFlagType.LIKE_EVERYONE,
        details: { likes: 300 },
      });
      prisma.userFlag.findMany.mockResolvedValue([flag]);

      const page = await service.flagQueue(UserFlagType.LIKE_EVERYONE);

      expect(prisma.userFlag.findMany).toHaveBeenCalledWith({
        where: { resolvedAt: null, type: UserFlagType.LIKE_EVERYONE },
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
        skip: 0,
        take: 21,
      });
      expect(page.data).toEqual([
        expect.objectContaining({
          id: flag.id,
          userName: 'Hoa',
          userStatus: 'HIDDEN',
          type: 'LIKE_EVERYONE',
          details: { likes: 300 },
        }),
      ]);
    });

    it('pages by offset and clamps the page size', async () => {
      prisma.userFlag.findMany.mockResolvedValue([
        buildUserFlag({ userId: member.id }),
        buildUserFlag({ userId: member.id }),
      ]);
      const page = await service.flagQueue(null, 1, encodeOffset(5));
      expect(prisma.userFlag.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { resolvedAt: null }, skip: 5, take: 2 }),
      );
      expect(page.pageInfo).toEqual({
        hasNextPage: true,
        hasPreviousPage: true,
        startCursor: encodeOffset(5),
        endCursor: encodeOffset(6),
      });

      prisma.userFlag.findMany.mockResolvedValue([]);
      await service.flagQueue(null, 1000);
      expect(prisma.userFlag.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ take: 101 }));
    });
  });

  describe('dismiss (MOD-39)', () => {
    it('closes one open flag with DISMISS, audited as `flag.dismiss`', async () => {
      const flag = buildUserFlag({ id: 'f1', userId: member.id, type: UserFlagType.RATE_LIMITED });
      prisma.userFlag.findUnique.mockResolvedValue(flag);
      prisma.userFlag.findUniqueOrThrow.mockResolvedValue({
        ...flag,
        resolvedAt: TEST_NOW,
        resolution: 'DISMISS',
      });

      const item = await service.dismiss(moderator.id, 'f1', meta);

      expect(flags.resolve).toHaveBeenCalledWith(
        member.id,
        UserFlagType.RATE_LIMITED,
        UserFlagResolution.DISMISS,
      );
      expect(safety.liftAutoHide).not.toHaveBeenCalled();
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: moderator.id,
          action: AdminAuditAction.FLAG_DISMISS,
          entityType: AdminAuditEntity.USER_FLAG,
          entityId: 'f1',
          targetUserId: member.id,
          after: { resolution: UserFlagResolution.DISMISS },
        }),
      );
      expect(item).toMatchObject({ id: 'f1', resolution: 'DISMISS', resolvedAt: TEST_NOW });
    });

    it('SAF-22: dismissing AUTO_HIDDEN also lifts the hide', async () => {
      const flag = buildUserFlag({ id: 'f1', userId: member.id, type: UserFlagType.AUTO_HIDDEN });
      prisma.userFlag.findUnique.mockResolvedValue(flag);
      prisma.userFlag.findUniqueOrThrow.mockResolvedValue(flag);
      await service.dismiss(moderator.id, 'f1', meta);
      expect(safety.liftAutoHide).toHaveBeenCalledWith(member.id, UserFlagResolution.DISMISS);
      expect(flags.resolve).not.toHaveBeenCalled();
    });

    it('NOT_FOUND for an unknown flag, ALREADY_RESOLVED for a closed one', async () => {
      prisma.userFlag.findUnique.mockResolvedValueOnce(null);
      await expect(service.dismiss(moderator.id, 'x', meta)).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_FOUND,
      });
      prisma.userFlag.findUnique.mockResolvedValueOnce(buildUserFlag({ resolvedAt: TEST_NOW }));
      await expect(service.dismiss(moderator.id, 'x', meta)).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_RESOLVED,
      });
      expect(audit.record).not.toHaveBeenCalled();
    });
  });
});
