import { Logger } from '@nestjs/common';
import {
  DismissReason,
  ModerationActionType,
  ModerationErrorCode,
  QueueItemType,
  ReportDecision,
  ReportStatus,
  UserFlagType,
} from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import { SafetyService } from '@modules/safety/safety.service';
import { UserFlagResolution } from '@modules/safety/safety.constants';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import {
  buildAdminAccount,
  buildModerationAction,
  buildModerationClaim,
  buildReport,
  buildUser,
  createPrismaMock,
  createTestingModule,
  type PrismaMock,
  TEST_NOW,
  useFixedClock,
  useRealClock,
} from '@test/index';
import type { AdminResolveReportInput } from '../dtos/admin-resolve-report.input';
import { ModerationActionsService } from './moderation-actions.service';
import { QueueClaimsService } from './queue-claims.service';
import { ReportQueueService } from './report-queue.service';

describe('ReportQueueService', () => {
  let service: ReportQueueService;
  let prisma: PrismaMock;
  const s3 = { createPresignedDownloadUrl: jest.fn() };
  const audit = { record: jest.fn() };
  const actions = { act: jest.fn() };
  const safety = { liftAutoHide: jest.fn() };
  const claims = { claimsFor: jest.fn(), assertFree: jest.fn(), drop: jest.fn() };
  const meta = { ip: '203.0.113.5', userAgent: 'jest' };
  const moderator = buildAdminAccount({ email: 'mod@example.test' });
  const target = buildUser({ firstName: 'Minh' });
  const report = buildReport({ id: 'r1', reportedId: target.id });

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    const module = await createTestingModule(
      [ReportQueueService],
      [
        { token: PrismaService, useValue: prisma },
        { token: S3Service, useValue: s3 },
        { token: AdminAuditService, useValue: audit },
        { token: ModerationActionsService, useValue: actions },
        { token: SafetyService, useValue: safety },
        { token: QueueClaimsService, useValue: claims },
      ],
    );
    service = module.get(ReportQueueService);
    claims.claimsFor.mockResolvedValue(new Map());
    prisma.user.findMany.mockResolvedValue([
      { id: target.id, status: target.status, firstName: target.firstName },
    ] as never);
    prisma.userFlag.findMany.mockResolvedValue([]);
    prisma.report.groupBy.mockResolvedValue([{ reportedId: target.id, _count: { _all: 2 } }] as never);
    s3.createPresignedDownloadUrl.mockImplementation(async ({ key }: { key: string }) => ({
      url: `https://s3.test/${key}`,
    }));
  });

  afterEach(useRealClock);

  describe('reportQueue (MOD-31, MOD-92)', () => {
    it('keeps the SQL order, with the target summary and live claims on each row', async () => {
      const second = buildReport({ id: 'r2', reportedId: target.id });
      prisma.$queryRaw.mockResolvedValue([{ id: 'r2' }, { id: 'r1' }]);
      prisma.report.findMany.mockResolvedValue([report, second]);
      prisma.userFlag.findMany.mockResolvedValue([{ userId: target.id }] as never);
      claims.claimsFor.mockResolvedValue(
        new Map([['r1', buildModerationClaim({ itemType: 'REPORT', itemId: 'r1' })]]),
      );

      const page = await service.reportQueue(null);

      expect(page.data.map((r) => r.id)).toEqual(['r2', 'r1']);
      expect(page.data[1]).toMatchObject({
        targetAutoHidden: true,
        targetOpenReports: 2,
        targetFirstName: 'Minh',
        claim: expect.objectContaining({ itemId: 'r1' }),
      });
      expect(claims.claimsFor).toHaveBeenCalledWith(QueueItemType.REPORT, ['r2', 'r1']);
      expect(page.pageInfo).toMatchObject({ hasNextPage: false, hasPreviousPage: false });
    });

    it('defaults to open statuses and passes the reason filter; one more row means a next page', async () => {
      prisma.$queryRaw.mockResolvedValue([{ id: 'r1' }, { id: 'extra' }]);
      prisma.report.findMany.mockResolvedValue([report]);

      const page = await service.reportQueue(undefined, 1, null, 'harassment' as never);

      const values = prisma.$queryRaw.mock.calls[0]!.slice(1);
      expect(values).toEqual(
        expect.arrayContaining([
          [ReportStatus.OPEN, ReportStatus.IN_REVIEW],
          'harassment',
          UserFlagType.AUTO_HIDDEN,
        ]),
      );
      expect(page.data).toHaveLength(1);
      expect(page.pageInfo.hasNextPage).toBe(true);
    });

    it('returns an empty page without loading rows', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      const page = await service.reportQueue(ReportStatus.ACTIONED);
      expect(page.data).toEqual([]);
      expect(prisma.report.findMany).not.toHaveBeenCalled();
    });
  });

  it('MOD-92: queue counts per report status, plus photos, flags, verifications, appeals and my live claims', async () => {
    prisma.report.groupBy.mockResolvedValue([{ status: 'OPEN', _count: { _all: 4 } }] as never);
    prisma.userFlag.count.mockResolvedValueOnce(1).mockResolvedValueOnce(3);
    prisma.photoReview.count.mockResolvedValue(5);
    prisma.report.findFirst.mockResolvedValue({ createdAt: TEST_NOW } as never);
    prisma.photoReview.findFirst.mockResolvedValue(null);
    prisma.moderationClaim.count.mockResolvedValue(2);
    prisma.verificationRequest.count.mockResolvedValue(6);
    prisma.verificationRequest.findFirst.mockResolvedValue({ submittedAt: TEST_NOW } as never);
    prisma.banAppeal.count.mockResolvedValue(7);

    const counts = await service.queueCounts(moderator.id);

    expect(counts).toEqual({
      reportsByStatus: [
        { status: 'OPEN', count: 4 },
        { status: 'IN_REVIEW', count: 0 },
        { status: 'ACTIONED', count: 0 },
        { status: 'DISMISSED', count: 0 },
      ],
      autoHidden: 1,
      pendingPhotos: 5,
      oldestOpenReportAt: TEST_NOW,
      oldestPendingPhotoAt: null,
      myClaims: 2,
      openFlags: 3,
      pendingVerifications: 6,
      oldestPendingVerificationAt: TEST_NOW,
      pendingAppeals: 7,
    });
    expect(prisma.moderationClaim.count).toHaveBeenCalledWith({
      where: { moderatorId: moderator.id, expiresAt: { gt: TEST_NOW } },
    });
  });

  describe('report (MOD-14, MOD-27)', () => {
    const evidence = {
      id: 'e1',
      createdAt: TEST_NOW,
      profileSnapshot: { photos: [{ photoId: 'p1', key: 'evidence/p1.jpg', bucket: 'b' }] },
      chatSnapshot: {
        messages: [
          { id: 'm1', photo: { key: 'evidence/m1.jpg', bucket: 'b' } },
          { id: 'm2', voice: { key: 'evidence/m2.m4a', bucket: 'b' } },
          { id: 'm3' },
        ],
      },
    };

    beforeEach(() => {
      prisma.report.findUnique.mockResolvedValue({ ...report, evidence: [evidence] } as never);
      prisma.report.findMany.mockResolvedValue([buildReport({ reportedId: target.id })]);
      prisma.moderationAction.findMany.mockResolvedValue([buildModerationAction({ userId: target.id })]);
      prisma.user.findUnique.mockResolvedValue({ firstName: 'Reporter' } as never);
    });

    it('with evidence:read shows the chat snapshot with signed photos and voice notes, and logs the view with chat', async () => {
      const detail = await service.report(moderator.id, 'r1', true, meta);

      expect(detail).toMatchObject({
        id: 'r1',
        reporterFirstName: 'Reporter',
        targetReports: [expect.any(Object)],
        targetActions: [expect.any(Object)],
      });
      expect(detail.evidence[0]).toMatchObject({
        photos: [{ photoId: 'p1', url: 'https://s3.test/evidence/p1.jpg' }],
        chatPhotos: [{ photoId: 'm1', url: 'https://s3.test/evidence/m1.jpg' }],
        chatVoices: [{ photoId: 'm2', url: 'https://s3.test/evidence/m2.m4a' }],
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: moderator.id,
          action: AdminAuditAction.EVIDENCE_VIEW,
          entityType: AdminAuditEntity.REPORT,
          entityId: 'r1',
          after: { reportedId: target.id, chat: true },
        }),
      );
    });

    it('MOD-34: without evidence:read the chat snapshot is withheld', async () => {
      const detail = await service.report(moderator.id, 'r1', false, meta);
      expect(detail.evidence[0]).toMatchObject({ chatSnapshot: null, chatPhotos: [], chatVoices: [] });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ after: { reportedId: target.id, chat: false } }),
      );
    });

    it('drops an evidence image that cannot be signed', async () => {
      jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      s3.createPresignedDownloadUrl.mockRejectedValue(new Error('gone'));
      const detail = await service.report(moderator.id, 'r1', true, meta);
      expect(detail.evidence[0]!.photos).toEqual([]);
    });

    it('NOT_FOUND for an unknown report', async () => {
      prisma.report.findUnique.mockResolvedValue(null);
      await expect(service.report(moderator.id, 'x', true, meta)).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_FOUND,
      });
      expect(audit.record).not.toHaveBeenCalled();
    });
  });

  describe('resolve (MOD-15, MOD-31)', () => {
    const note = 'Checked the chat, nothing against the rules';
    const dismiss = (o: Partial<AdminResolveReportInput> = {}): AdminResolveReportInput => ({
      reportId: 'r1',
      decision: ReportDecision.DISMISS,
      note,
      ...o,
    });

    beforeEach(() => {
      prisma.report.findUnique.mockResolvedValue(report);
      prisma.report.findUniqueOrThrow.mockResolvedValue(report);
      prisma.report.updateMany.mockResolvedValue({ count: 1 });
    });

    it('NOT_FOUND, ALREADY_RESOLVED for a closed report, NOTE_REQUIRED under 10 characters', async () => {
      prisma.report.findUnique.mockResolvedValueOnce(null);
      await expect(service.resolve(moderator.id, dismiss(), meta)).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_FOUND,
      });
      prisma.report.findUnique.mockResolvedValueOnce({ ...report, status: ReportStatus.DISMISSED });
      await expect(service.resolve(moderator.id, dismiss(), meta)).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_RESOLVED,
      });
      await expect(service.resolve(moderator.id, dismiss({ note: ' tiny ' }), meta)).rejects.toMatchObject({
        code: ModerationErrorCode.NOTE_REQUIRED,
      });
    });

    it('MOD-12a: CLAIMED while another moderator holds the report', async () => {
      const claimed = Object.assign(new Error('claimed'), { code: ModerationErrorCode.CLAIMED });
      claims.assertFree.mockRejectedValueOnce(claimed);
      await expect(service.resolve(moderator.id, dismiss(), meta)).rejects.toBe(claimed);
      expect(claims.assertFree).toHaveBeenCalledWith(moderator.id, QueueItemType.REPORT, ['r1']);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('DISMISS closes only this report as NO_ACTION by default, drops its claim and audits the resolution', async () => {
      prisma.report.count.mockResolvedValue(1);

      await service.resolve(moderator.id, dismiss(), meta);

      expect(prisma.report.updateMany).toHaveBeenCalledWith({
        where: { id: 'r1', status: { in: [ReportStatus.OPEN, ReportStatus.IN_REVIEW] } },
        data: {
          status: ReportStatus.DISMISSED,
          resolution: 'NO_ACTION',
          resolvedById: moderator.id,
          resolvedAt: TEST_NOW,
        },
      });
      expect(claims.drop).toHaveBeenCalledWith(QueueItemType.REPORT, ['r1'], prisma);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AdminAuditAction.REPORT_RESOLVE,
          after: expect.objectContaining({ status: 'DISMISSED', resolution: 'NO_ACTION', note }),
        }),
        prisma,
      );
      expect(safety.liftAutoHide).not.toHaveBeenCalled();
    });

    it('SAF-17: NOT_A_VIOLATION is stored as chosen, and the last open report lifts the auto-hide', async () => {
      prisma.report.count.mockResolvedValue(0);
      await service.resolve(moderator.id, dismiss({ dismissReason: DismissReason.NOT_A_VIOLATION }), meta);
      expect(prisma.report.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ resolution: 'NOT_A_VIOLATION' }) }),
      );
      expect(safety.liftAutoHide).toHaveBeenCalledWith(target.id, UserFlagResolution.DISMISS);
    });

    it('DISMISS is ALREADY_RESOLVED when the report closed meanwhile', async () => {
      prisma.report.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.resolve(moderator.id, dismiss(), meta)).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_RESOLVED,
      });
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('ACTION without a sanction is ACTION_REQUIRED', async () => {
      await expect(
        service.resolve(moderator.id, dismiss({ decision: ReportDecision.ACTION }), meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.ACTION_REQUIRED,
      });
    });

    describe('ACTION', () => {
      const taken = buildModerationAction({
        id: 'action-1',
        type: ModerationActionType.SUSPEND,
        userId: target.id,
      });
      const act = dismiss({
        decision: ReportDecision.ACTION,
        action: { type: ModerationActionType.SUSPEND, reason: 'harassment', days: 7 },
      });

      beforeEach(() => {
        actions.act.mockImplementation(async (_actor, _input, _meta, within) => within(prisma, taken));
      });

      it('MOD-31: applies the sanction to the target and closes every open report as ACTIONED in its transaction', async () => {
        prisma.report.findMany.mockResolvedValue([{ id: 'r1' }, { id: 'r9' }] as never);

        await service.resolve(moderator.id, act, meta);

        expect(actions.act).toHaveBeenCalledWith(
          moderator.id,
          {
            type: ModerationActionType.SUSPEND,
            reason: 'harassment',
            days: 7,
            userId: target.id,
            note,
            reportId: 'r1',
          },
          meta,
          expect.any(Function),
        );
        expect(prisma.report.updateMany).toHaveBeenCalledWith({
          where: { id: { in: ['r1', 'r9'] } },
          data: {
            status: ReportStatus.ACTIONED,
            resolution: 'SUSPEND',
            resolvedById: moderator.id,
            resolvedAt: TEST_NOW,
          },
        });
        expect(claims.drop).toHaveBeenCalledWith(QueueItemType.REPORT, ['r1', 'r9'], prisma);
        expect(audit.record).toHaveBeenCalledWith(
          expect.objectContaining({
            after: expect.objectContaining({ actionId: 'action-1', closedReportIds: ['r1', 'r9'] }),
          }),
          prisma,
        );
      });

      it('rolls back with ALREADY_RESOLVED when this report closed meanwhile', async () => {
        prisma.report.findMany.mockResolvedValue([{ id: 'r9' }] as never);
        await expect(service.resolve(moderator.id, act, meta)).rejects.toMatchObject({
          code: ModerationErrorCode.ALREADY_RESOLVED,
        });
        expect(prisma.report.updateMany).not.toHaveBeenCalled();
      });
    });
  });
});
