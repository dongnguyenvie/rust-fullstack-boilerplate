import {
  AppealDecision,
  ModerationActionType,
  ModerationDecision,
  PermissionKey,
  QueueItemType,
  ReportDecision,
} from '@repo/core';
import type { StaffPrincipal } from '@core/auth/principals';
import type { StaffAccess } from '@core/auth/staff-access.port';
import { AdminAppealResolver } from './moderation-admin-appeals.resolver';
import { AdminVerificationResolver } from './moderation-admin-verification.resolver';
import { AppealResolver } from './moderation-appeals.resolver';
import { ModerationNoticesResolver } from './moderation-notices.resolver';
import { ModerationResolver } from './moderation.resolver';
import { VerificationResolver } from './moderation-verification.resolver';
import { AppealsService } from './services/appeals.service';
import { BanListService } from './services/ban-list.service';
import { FlagQueueService } from './services/flag-queue.service';
import { ModerationActionsService } from './services/moderation-actions.service';
import { ModerationNoticesService } from './services/moderation-notices.service';
import { PhotoReviewQueueService } from './services/photo-review-queue.service';
import { QueueClaimsService } from './services/queue-claims.service';
import { ReportQueueService } from './services/report-queue.service';
import { VerificationReviewService } from './services/verification-review.service';
import { VerificationSubmissionService } from './services/verification-submission.service';

const fns = <K extends string>(...names: K[]) =>
  Object.fromEntries(names.map((n) => [n, jest.fn()])) as Record<K, jest.Mock>;

describe('moderation resolvers', () => {
  const photos = fns('photoQueue', 'reviewPhoto');
  const reports = fns('reportQueue', 'queueCounts', 'report', 'resolve');
  const actions = fns(
    'act',
    'history',
    'banEntries',
    'addBanEntry',
    'removeBanEntry',
    'notices',
    'acknowledge',
  );
  const claims = fns('claim', 'release');
  const flags = fns('flagQueue', 'dismiss');
  const appeals = fns('submit', 'queue', 'decide');
  const verification = fns('mine', 'start', 'createUpload', 'submit', 'queue', 'review');
  const access = { require: jest.fn(), can: jest.fn() };
  const staff = { id: 'staff-1', permissions: [] } as unknown as StaffPrincipal;
  const member = { id: 'member-1' } as never;
  const meta = { ip: '203.0.113.4', userAgent: 'jest' };
  let moderation: ModerationResolver;
  let notices: ModerationNoticesResolver;
  let appealResolver: AppealResolver;
  let adminAppeals: AdminAppealResolver;
  let memberVerification: VerificationResolver;
  let adminVerification: AdminVerificationResolver;

  // Constructed directly: compiling them in a module would build their route guards (ConsentGuard, rate limits).
  beforeEach(() => {
    moderation = new ModerationResolver(
      photos as unknown as PhotoReviewQueueService,
      reports as unknown as ReportQueueService,
      actions as unknown as ModerationActionsService,
      actions as unknown as BanListService,
      claims as unknown as QueueClaimsService,
      flags as unknown as FlagQueueService,
      access as unknown as StaffAccess,
    );
    notices = new ModerationNoticesResolver(actions as unknown as ModerationNoticesService);
    appealResolver = new AppealResolver(appeals as unknown as AppealsService);
    adminAppeals = new AdminAppealResolver(
      appeals as unknown as AppealsService,
      access as unknown as StaffAccess,
    );
    memberVerification = new VerificationResolver(verification as unknown as VerificationSubmissionService);
    adminVerification = new AdminVerificationResolver(verification as unknown as VerificationReviewService);
  });

  describe('ModerationResolver', () => {
    it.each([
      [QueueItemType.PHOTO, PermissionKey.PHOTO_REVIEW],
      [QueueItemType.REPORT, PermissionKey.REPORT_RESOLVE],
      [QueueItemType.VERIFICATION, PermissionKey.PHOTO_REVIEW],
    ])('MOD-12a: claiming a %s needs %s', async (type, permission) => {
      claims.claim.mockResolvedValue({ itemId: 'i1' });
      await expect(moderation.adminClaimQueueItem(staff, { type, id: 'i1' })).resolves.toEqual({
        claim: { itemId: 'i1' },
      });
      expect(access.require).toHaveBeenCalledWith(staff, permission, 'adminClaimQueueItem');
      expect(claims.claim).toHaveBeenCalledWith('staff-1', type, 'i1');
    });

    it('MOD-12a: a refused permission stops the claim', async () => {
      access.require.mockRejectedValueOnce(new Error('FORBIDDEN'));
      await expect(
        moderation.adminClaimQueueItem(staff, { type: QueueItemType.PHOTO, id: 'i1' }),
      ).rejects.toThrow('FORBIDDEN');
      expect(claims.claim).not.toHaveBeenCalled();
    });

    it('releases the caller’s claim as { ok }', async () => {
      claims.release.mockResolvedValue(true);
      await expect(
        moderation.adminReleaseQueueItem(staff, { type: QueueItemType.REPORT, id: 'r1' }),
      ).resolves.toEqual({ ok: true });
      expect(claims.release).toHaveBeenCalledWith('staff-1', QueueItemType.REPORT, 'r1');
    });

    it.each([
      [ModerationActionType.WARN, PermissionKey.USER_WARN],
      [ModerationActionType.SUSPEND, PermissionKey.USER_SUSPEND],
      [ModerationActionType.BAN, PermissionKey.USER_BAN],
      [ModerationActionType.RESTORE, PermissionKey.USER_RESTORE],
      [ModerationActionType.CLEAR_CONTENT, PermissionKey.USER_WARN],
    ])('MOD-34: a %s sanction needs %s', async (type, permission) => {
      actions.act.mockResolvedValue({ id: 'a1' });
      const input = { userId: 'u1', type, reason: 'spam', note: 'long enough note' };
      await expect(moderation.adminModerateUser(staff, input, meta)).resolves.toEqual({
        action: { id: 'a1' },
      });
      expect(access.require).toHaveBeenCalledWith(staff, permission, 'adminModerateUser');
      expect(actions.act).toHaveBeenCalledWith('staff-1', input, meta);
    });

    it('MOD-34: resolving a report with an action also needs that sanction permission; a dismiss does not', async () => {
      reports.resolve.mockResolvedValue({ id: 'r1' });
      const act = {
        reportId: 'r1',
        decision: ReportDecision.ACTION,
        note: 'long enough note',
        action: { type: ModerationActionType.BAN, reason: 'spam' },
      };
      await expect(moderation.adminResolveReport(staff, act, meta)).resolves.toEqual({
        report: { id: 'r1' },
      });
      expect(access.require).toHaveBeenCalledWith(staff, PermissionKey.USER_BAN, 'adminResolveReport');

      access.require.mockClear();
      await moderation.adminResolveReport(
        staff,
        { reportId: 'r1', decision: ReportDecision.DISMISS, note: 'long enough note' },
        meta,
      );
      expect(access.require).not.toHaveBeenCalled();
      expect(reports.resolve).toHaveBeenLastCalledWith(
        'staff-1',
        expect.objectContaining({ decision: ReportDecision.DISMISS }),
        meta,
      );
    });

    it('MOD-34: the chat snapshot follows evidence:read', async () => {
      access.can.mockReturnValue(false);
      reports.report.mockResolvedValue({ id: 'r1' });
      await expect(moderation.adminReport(staff, { id: 'r1' }, meta)).resolves.toEqual({
        report: { id: 'r1' },
      });
      expect(access.can).toHaveBeenCalledWith(staff, PermissionKey.EVIDENCE_READ);
      expect(reports.report).toHaveBeenCalledWith('staff-1', 'r1', false, meta);
    });

    it('passes queue filters through and wraps payloads', async () => {
      reports.reportQueue.mockResolvedValue('page');
      await moderation.adminReportQueue({ status: undefined, first: 5, after: 'c', reason: 'spam' } as never);
      expect(reports.reportQueue).toHaveBeenCalledWith(undefined, 5, 'c', 'spam');

      reports.queueCounts.mockResolvedValue({ myClaims: 1 });
      await expect(moderation.adminModerationQueueCounts(staff)).resolves.toEqual({
        counts: { myClaims: 1 },
      });

      flags.flagQueue.mockResolvedValue('flags');
      await expect(moderation.adminFlagQueue({ type: undefined, first: 3 } as never)).resolves.toBe('flags');
      flags.dismiss.mockResolvedValue({ id: 'f1' });
      await expect(moderation.adminDismissFlag(staff, { id: 'f1' }, meta)).resolves.toEqual({
        flag: { id: 'f1' },
      });

      photos.photoQueue.mockResolvedValue('photos');
      await expect(moderation.adminPhotoQueue({ first: 2 } as never)).resolves.toBe('photos');
      photos.reviewPhoto.mockResolvedValue({ id: 'p1' });
      await expect(
        moderation.adminReviewPhoto(
          staff,
          { reviewId: 'p1', decision: ModerationDecision.REJECT, reason: 'nudity' },
          meta,
        ),
      ).resolves.toEqual({ item: { id: 'p1' } });
      expect(photos.reviewPhoto).toHaveBeenCalledWith(
        'staff-1',
        'p1',
        ModerationDecision.REJECT,
        'nudity',
        meta,
      );

      actions.history.mockResolvedValue([]);
      await expect(moderation.adminModerationActions({ userId: 'u1' })).resolves.toEqual({ actions: [] });
    });

    it('wraps the ban-list operations', async () => {
      actions.banEntries.mockResolvedValue('entries');
      await expect(moderation.adminBanEntries({ first: 50 } as never)).resolves.toBe('entries');
      actions.addBanEntry.mockResolvedValue({ id: 'b1' });
      const add = { kind: 'EMAIL', value: 'a@b.c', reason: 'spam', note: 'known spammer' } as never;
      await expect(moderation.adminAddBanEntry(staff, add, meta)).resolves.toEqual({ entry: { id: 'b1' } });
      expect(actions.addBanEntry).toHaveBeenCalledWith('staff-1', add, meta);
      actions.removeBanEntry.mockResolvedValue(true);
      await expect(
        moderation.adminRemoveBanEntry(staff, { id: 'b1', note: 'mistake made' }, meta),
      ).resolves.toEqual({ ok: true });
    });
  });

  describe('member resolvers', () => {
    it('MOD-33: notices and their acknowledgement are scoped to the signed-in member', async () => {
      actions.notices.mockResolvedValue([]);
      await expect(notices.myModerationNotices(member)).resolves.toEqual({ notices: [] });
      expect(actions.notices).toHaveBeenCalledWith('member-1');
      actions.acknowledge.mockResolvedValue(true);
      await expect(notices.acknowledgeModerationNotice(member, { id: 'w1' })).resolves.toEqual({ ok: true });
      expect(actions.acknowledge).toHaveBeenCalledWith('member-1', 'w1');
    });

    it('MOD-82: submitBanAppeal passes the client meta for the IP', async () => {
      appeals.submit.mockResolvedValue({ id: 'ap1' });
      const input = { appealToken: 't', message: 'please review this decision' };
      await expect(appealResolver.submitBanAppeal(input, meta)).resolves.toEqual({ appeal: { id: 'ap1' } });
      expect(appeals.submit).toHaveBeenCalledWith(input, meta);
    });

    it('MOD-60..63: the verification flow runs for the signed-in member', async () => {
      verification.mine.mockResolvedValue({ status: 'NONE' });
      await expect(memberVerification.myVerification(member)).resolves.toEqual({
        verification: { status: 'NONE' },
      });
      verification.start.mockResolvedValue({ id: 'v1' });
      await expect(memberVerification.startVerification(member)).resolves.toEqual({ request: { id: 'v1' } });
      verification.createUpload.mockResolvedValue({ uploadId: 'f1' });
      await expect(
        memberVerification.createVerificationUpload(member, {
          requestId: 'v1',
          contentType: 'image/jpeg',
          sizeBytes: 10,
        }),
      ).resolves.toEqual({ upload: { uploadId: 'f1' } });
      expect(verification.createUpload).toHaveBeenCalledWith('member-1', 'v1', 'image/jpeg', 10);
      verification.submit.mockResolvedValue({ status: 'PENDING' });
      await expect(memberVerification.submitVerification(member, { requestId: 'v1' })).resolves.toEqual({
        verification: { status: 'PENDING' },
      });
    });
  });

  describe('admin appeals and verification', () => {
    it('MOD-85: an overturn also needs user:restore; an uphold does not', async () => {
      appeals.decide.mockResolvedValue({ id: 'ap1' });
      const overturn = { appealId: 'ap1', decision: AppealDecision.OVERTURN, note: 'long enough note' };
      await expect(adminAppeals.adminDecideBanAppeal(staff, overturn, meta)).resolves.toEqual({
        appeal: { id: 'ap1' },
      });
      expect(access.require).toHaveBeenCalledWith(staff, PermissionKey.USER_RESTORE, 'adminDecideBanAppeal');

      access.require.mockClear();
      await adminAppeals.adminDecideBanAppeal(staff, { ...overturn, decision: AppealDecision.UPHOLD }, meta);
      expect(access.require).not.toHaveBeenCalled();
    });

    it('MOD-84: the appeal queue defaults the status to null (pending)', async () => {
      appeals.queue.mockResolvedValue('page');
      await expect(adminAppeals.adminAppealQueue({ first: 10 } as never)).resolves.toBe('page');
      expect(appeals.queue).toHaveBeenCalledWith(null, 10, undefined);
    });

    it('MOD-64, MOD-65: queue and review pass through with the moderator id', async () => {
      verification.queue.mockResolvedValue('page');
      await expect(adminVerification.adminVerificationQueue({ first: 5 } as never)).resolves.toBe('page');
      verification.review.mockResolvedValue({ id: 'v1' });
      await expect(
        adminVerification.adminReviewVerification(
          staff,
          { requestId: 'v1', decision: ModerationDecision.APPROVE },
          meta,
        ),
      ).resolves.toEqual({ item: { id: 'v1' } });
      expect(verification.review).toHaveBeenCalledWith(
        'staff-1',
        'v1',
        ModerationDecision.APPROVE,
        undefined,
        meta,
      );
    });
  });
});
