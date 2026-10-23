import { BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  DAY_MS,
  FileFeatureType,
  HOUR_MS,
  MemberStatus,
  MemberVerificationStatus,
  ModerationDecision,
  ModerationErrorCode,
  QueueItemType,
  VerificationMethod,
  VerificationPose,
} from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import { FilesService } from '@modules/files';
import { PhotosService } from '@modules/photos';
import { AdminAuditService } from '@core/audit/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
import {
  buildAdminAccount,
  buildPhoto,
  buildUser,
  buildVerificationRequest,
  createConfigFake,
  createEventsSpy,
  createPrismaMock,
  createTestingModule,
  type PrismaMock,
  TEST_NOW,
  useFixedClock,
  useRealClock,
} from '@test/index';
import { VERIFICATION_EVENTS } from '../moderation.events';
import { FACE_VERIFICATION_PROVIDER } from '../providers/face-verification.provider';
import { VerificationStatus } from '../verification.constants';
import { QueueClaimsService } from './queue-claims.service';
import { VerificationDecisionService } from './verification-decision.service';
import { VerificationReviewService } from './verification-review.service';
import { VerificationSubmissionService } from './verification-submission.service';
import { VerificationService } from './verification.service';

describe('VerificationService', () => {
  let service: VerificationService;
  let submission: VerificationSubmissionService;
  let reviewService: VerificationReviewService;
  let decision: VerificationDecisionService;
  let prisma: PrismaMock;
  let events: ReturnType<typeof createEventsSpy>;
  let config: Record<string, unknown>;
  const s3 = { createPresignedDownloadUrl: jest.fn(), deleteObject: jest.fn() };
  const files = {
    createPresignedUpload: jest.fn(),
    confirmUpload: jest.fn(),
    attach: jest.fn(),
    release: jest.fn(),
  };
  const photos = { visiblePhotos: jest.fn() };
  const audit = { record: jest.fn() };
  const claims = { assertFree: jest.fn(), drop: jest.fn(), claimsFor: jest.fn() };
  const provider = { verify: jest.fn() };
  const meta = { ip: '203.0.113.1', userAgent: 'jest' };
  const moderator = buildAdminAccount();
  const member = buildUser();
  const main = buildPhoto({ userId: member.id, position: 0 });

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    events = createEventsSpy();
    config = {};
    const module = await createTestingModule(
      [
        VerificationService,
        VerificationSubmissionService,
        VerificationReviewService,
        VerificationDecisionService,
      ],
      [
        { token: PrismaService, useValue: prisma },
        { token: ConfigService, useValue: createConfigFake(config) },
        { token: EventEmitter2, useValue: events },
        { token: S3Service, useValue: s3 },
        { token: FilesService, useValue: files },
        { token: PhotosService, useValue: photos },
        { token: AdminAuditService, useValue: audit },
        { token: QueueClaimsService, useValue: claims },
        { token: FACE_VERIFICATION_PROVIDER, useValue: provider },
      ],
    );
    service = module.get(VerificationService);
    submission = module.get(VerificationSubmissionService);
    reviewService = module.get(VerificationReviewService);
    decision = module.get(VerificationDecisionService);
    s3.createPresignedDownloadUrl.mockImplementation(async ({ key }: { key: string }) => ({
      url: `https://s3.test/${key}`,
    }));
    claims.claimsFor.mockResolvedValue(new Map());
    prisma.user.findMany.mockResolvedValue([]);
    prisma.photo.findMany.mockResolvedValue([]);
    prisma.verificationRequest.groupBy.mockResolvedValue([] as never);
  });

  afterEach(useRealClock);

  describe('start (MOD-60, MOD-61)', () => {
    beforeEach(() => {
      prisma.user.findUnique.mockResolvedValue(member);
      prisma.profile.findUnique.mockResolvedValue({ verifiedAt: null, verifiedPhotoIds: [] } as never);
      prisma.verificationRequest.findFirst.mockResolvedValue(null);
      prisma.verificationRequest.count.mockResolvedValue(0);
      prisma.photo.findFirst.mockResolvedValue({ id: main.id } as never);
      prisma.verificationRequest.create.mockImplementation((async ({ data }: { data: object }) =>
        buildVerificationRequest({ id: 'req-1', status: 'STARTED', ...data })) as never);
    });

    it('picks one of the six poses, drops older STARTED requests and creates a STARTED request', async () => {
      const result = await submission.start(member.id);

      expect(result.id).toBe('req-1');
      expect(Object.values(VerificationPose)).toContain(result.pose);
      expect(prisma.verificationRequest.deleteMany).toHaveBeenCalledWith({
        where: { userId: member.id, status: VerificationStatus.STARTED },
      });
      expect(prisma.verificationRequest.create).toHaveBeenCalledWith({
        data: { userId: member.id, pose: result.pose },
      });
    });

    it('NOT_ELIGIBLE unless the member is active', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ status: MemberStatus.SUSPENDED }));
      await expect(submission.start(member.id)).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_ELIGIBLE,
      });
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(submission.start(member.id)).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_ELIGIBLE,
      });
    });

    it('MOD-66: ALREADY_VERIFIED while the badge is valid (the main photo is in the verified set)', async () => {
      prisma.profile.findUnique.mockResolvedValue({
        verifiedAt: TEST_NOW,
        verifiedPhotoIds: [main.id],
      } as never);
      await expect(submission.start(member.id)).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_VERIFIED,
      });
    });

    it('MOD-66: a dropped badge (main photo changed) can start again', async () => {
      prisma.profile.findUnique.mockResolvedValue({
        verifiedAt: TEST_NOW,
        verifiedPhotoIds: ['old-photo'],
      } as never);
      await expect(submission.start(member.id)).resolves.toMatchObject({ id: 'req-1' });
    });

    it('ALREADY_PENDING while a request waits for a decision', async () => {
      prisma.verificationRequest.findFirst.mockResolvedValue({ id: 'pending' } as never);
      await expect(submission.start(member.id)).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_PENDING,
      });
    });

    it('NO_APPROVED_PHOTO without an approved profile photo', async () => {
      prisma.photo.findFirst.mockResolvedValue(null);
      await expect(submission.start(member.id)).rejects.toMatchObject({
        code: ModerationErrorCode.NO_APPROVED_PHOTO,
      });
    });

    it('TOO_MANY_ATTEMPTS after 5 rejections in 24 h', async () => {
      prisma.verificationRequest.count.mockResolvedValue(5);
      await expect(submission.start(member.id)).rejects.toMatchObject({
        code: ModerationErrorCode.TOO_MANY_ATTEMPTS,
      });
      expect(prisma.verificationRequest.count).toHaveBeenCalledWith({
        where: {
          userId: member.id,
          status: VerificationStatus.REJECTED,
          decidedAt: { gte: new Date(TEST_NOW.getTime() - 24 * HOUR_MS) },
        },
      });
    });
  });

  describe('createUpload (MOD-60)', () => {
    it('hands out a private VERIFICATION_SELFIE upload and stores it on the started request', async () => {
      prisma.verificationRequest.findFirst.mockResolvedValue(
        buildVerificationRequest({ id: 'req-1', userId: member.id, status: 'STARTED' }),
      );
      files.createPresignedUpload.mockResolvedValue({
        file: { id: 'file-1', key: 'files/u/verification_selfie/x.jpg', bucket: 'private' },
        uploadUrl: 'https://s3.test/put',
        expiresAt: TEST_NOW,
      });

      const upload = await submission.createUpload(member.id, 'req-1', 'image/jpeg', 1000);

      expect(files.createPresignedUpload).toHaveBeenCalledWith(
        expect.objectContaining({
          featureType: FileFeatureType.VERIFICATION_SELFIE,
          isPublic: false,
          contentType: 'image/jpeg',
          fileSize: 1000,
        }),
        member.id,
      );
      expect(prisma.verificationRequest.update).toHaveBeenCalledWith({
        where: { id: 'req-1' },
        data: { fileId: 'file-1', storageKey: 'files/u/verification_selfie/x.jpg', bucket: 'private' },
      });
      expect(upload).toEqual({ uploadId: 'file-1', uploadUrl: 'https://s3.test/put', expiresAt: TEST_NOW });
    });

    it("NOT_FOUND for another member's request, ALREADY_RESOLVED once submitted", async () => {
      prisma.verificationRequest.findFirst.mockResolvedValueOnce(null);
      await expect(submission.createUpload(member.id, 'req-1', 'image/jpeg', 1)).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_FOUND,
      });
      prisma.verificationRequest.findFirst.mockResolvedValueOnce(
        buildVerificationRequest({ status: 'PENDING' }),
      );
      await expect(submission.createUpload(member.id, 'req-1', 'image/jpeg', 1)).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_RESOLVED,
      });
    });
  });

  describe('submit (MOD-62)', () => {
    const started = buildVerificationRequest({
      id: 'req-1',
      userId: member.id,
      status: 'STARTED',
      photoIds: [],
    });

    beforeEach(() => {
      prisma.verificationRequest.findFirst.mockImplementation((async ({
        where,
      }: {
        where: { id?: string };
      }) => (where.id ? started : null)) as never);
      files.confirmUpload.mockResolvedValue({});
      files.attach.mockResolvedValue(true);
      photos.visiblePhotos.mockResolvedValue(new Map([[member.id, [{ id: 'p1' }, { id: 'p2' }]]]));
      prisma.profile.findUnique.mockResolvedValue(null);
      prisma.photo.findFirst.mockResolvedValue(null);
      prisma.verificationRequest.count.mockResolvedValue(0);
    });

    it('confirms the upload, attaches it, snapshots the approved photo ids and queues the request', async () => {
      await submission.submit(member.id, 'req-1');

      expect(files.confirmUpload).toHaveBeenCalledWith(started.fileId, member.id);
      expect(files.attach).toHaveBeenCalledWith(started.fileId, member.id, prisma);
      expect(prisma.verificationRequest.update).toHaveBeenCalledWith({
        where: { id: 'req-1' },
        data: { status: VerificationStatus.PENDING, photoIds: ['p1', 'p2'], submittedAt: TEST_NOW },
      });
      expect(events.named(VERIFICATION_EVENTS.submitted)).toEqual([
        { event: VERIFICATION_EVENTS.submitted, payload: { requestId: 'req-1' } },
      ]);
    });

    it('is idempotent: a request already submitted only returns the state', async () => {
      prisma.verificationRequest.findFirst.mockImplementation((async ({
        where,
      }: {
        where: { id?: string };
      }) => (where.id ? { ...started, status: 'PENDING' } : null)) as never);
      await expect(submission.submit(member.id, 'req-1')).resolves.toMatchObject({
        status: MemberVerificationStatus.NONE,
      });
      expect(files.confirmUpload).not.toHaveBeenCalled();
    });

    it('UPLOAD_MISSING before an upload URL was asked for, when the object is missing, or when the file cannot be attached', async () => {
      prisma.verificationRequest.findFirst.mockImplementationOnce((async () => ({
        ...started,
        fileId: null,
      })) as never);
      await expect(submission.submit(member.id, 'req-1')).rejects.toMatchObject({
        code: ModerationErrorCode.UPLOAD_MISSING,
      });

      files.confirmUpload.mockRejectedValueOnce(new BadRequestException('not uploaded'));
      await expect(submission.submit(member.id, 'req-1')).rejects.toMatchObject({
        code: ModerationErrorCode.UPLOAD_MISSING,
      });

      files.attach.mockResolvedValueOnce(false);
      await expect(submission.submit(member.id, 'req-1')).rejects.toMatchObject({
        code: ModerationErrorCode.UPLOAD_MISSING,
      });
    });

    it('rethrows an unexpected confirm failure', async () => {
      files.confirmUpload.mockRejectedValueOnce(new Error('s3 down'));
      await expect(submission.submit(member.id, 'req-1')).rejects.toThrow('s3 down');
    });

    it('NO_APPROVED_PHOTO when no approved photo is left to snapshot', async () => {
      photos.visiblePhotos.mockResolvedValue(new Map());
      await expect(submission.submit(member.id, 'req-1')).rejects.toMatchObject({
        code: ModerationErrorCode.NO_APPROVED_PHOTO,
      });
    });

    it('ALREADY_PENDING when another request was queued meanwhile', async () => {
      prisma.verificationRequest.findFirst.mockImplementation((async ({
        where,
      }: {
        where: { id?: string };
      }) => (where.id ? started : { id: 'other' })) as never);
      await expect(submission.submit(member.id, 'req-1')).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_PENDING,
      });
    });
  });

  describe('mine (MOD-63)', () => {
    it('reports the latest decided request, the badge, the last rejection reason and attempts left', async () => {
      prisma.profile.findUnique.mockResolvedValue({ verifiedAt: null, verifiedPhotoIds: [] } as never);
      prisma.photo.findFirst.mockResolvedValue({ id: main.id } as never);
      prisma.verificationRequest.findFirst.mockResolvedValue(
        buildVerificationRequest({ status: 'REJECTED', reason: 'pose_mismatch' }),
      );
      prisma.verificationRequest.count.mockResolvedValue(2);

      await expect(submission.mine(member.id)).resolves.toEqual({
        status: MemberVerificationStatus.REJECTED,
        badge: false,
        verifiedAt: null,
        reason: 'pose_mismatch',
        attemptsLeft: 3,
      });
    });

    it('NONE with all attempts before any request; the badge once approved', async () => {
      prisma.profile.findUnique.mockResolvedValue({
        verifiedAt: TEST_NOW,
        verifiedPhotoIds: [main.id],
      } as never);
      prisma.photo.findFirst.mockResolvedValue({ id: main.id } as never);
      prisma.verificationRequest.findFirst.mockResolvedValue(null);
      prisma.verificationRequest.count.mockResolvedValue(7);
      await expect(submission.mine(member.id)).resolves.toMatchObject({
        status: 'NONE',
        badge: true,
        verifiedAt: TEST_NOW,
        reason: null,
        attemptsLeft: 0,
      });
    });
  });

  describe('queue (MOD-64)', () => {
    it('lists pending requests oldest first with the selfie, the pose, the snapshot photos in position order and earlier rejections', async () => {
      const p0 = buildPhoto({ id: 'p0', position: 0, storageKey: 'k0' });
      const p1 = buildPhoto({ id: 'p1', position: 1, storageKey: 'k1' });
      const request = buildVerificationRequest({
        id: 'req-1',
        userId: member.id,
        photoIds: ['p1', 'p0'],
        pose: 'WAVE',
      });
      prisma.verificationRequest.findMany.mockResolvedValue([request]);
      prisma.user.findMany.mockResolvedValue([
        { id: member.id, firstName: 'Lan', name: 'Lan Nguyen' },
      ] as never);
      prisma.photo.findMany.mockResolvedValue([p1, p0]);
      prisma.verificationRequest.groupBy.mockResolvedValue([
        { userId: member.id, _count: { _all: 2 } },
      ] as never);

      const page = await reviewService.queue();

      expect(prisma.verificationRequest.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: VerificationStatus.PENDING },
          orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
        }),
      );
      expect(claims.claimsFor).toHaveBeenCalledWith(QueueItemType.VERIFICATION, ['req-1']);
      expect(page.data[0]).toMatchObject({
        id: 'req-1',
        userName: 'Lan',
        pose: 'WAVE',
        selfieUrl: `https://s3.test/${request.storageKey}`,
        photos: [
          { id: 'p0', url: 'https://s3.test/k0' },
          { id: 'p1', url: 'https://s3.test/k1' },
        ],
        previousRejections: 2,
        claim: null,
      });
      expect(s3.createPresignedDownloadUrl).toHaveBeenCalledWith(expect.objectContaining({ expiresIn: 600 }));
    });
  });

  describe('review (MOD-65)', () => {
    const pending = buildVerificationRequest({ id: 'req-1', userId: member.id, photoIds: ['p1'] });

    beforeEach(() => {
      prisma.verificationRequest.findUnique.mockResolvedValue(pending);
      prisma.verificationRequest.updateMany.mockResolvedValue({ count: 1 });
      prisma.verificationRequest.findUniqueOrThrow.mockImplementation((async () => ({
        ...pending,
        status: 'APPROVED',
      })) as never);
    });

    it('approves: sets verified_at and the photo snapshot in the same transaction, audits, ends the claim and emits the decision', async () => {
      await reviewService.review(moderator.id, 'req-1', ModerationDecision.APPROVE, null, meta);

      expect(claims.assertFree).toHaveBeenCalledWith(moderator.id, QueueItemType.VERIFICATION, ['req-1']);
      expect(prisma.verificationRequest.updateMany).toHaveBeenCalledWith({
        where: { id: 'req-1', status: VerificationStatus.PENDING },
        data: {
          status: 'APPROVED',
          method: VerificationMethod.MANUAL,
          reason: null,
          reviewedById: moderator.id,
          decidedAt: TEST_NOW,
        },
      });
      expect(prisma.profile.updateMany).toHaveBeenCalledWith({
        where: { userId: member.id },
        data: { verifiedAt: TEST_NOW, verifiedPhotoIds: ['p1'] },
      });
      expect(claims.drop).toHaveBeenCalledWith(QueueItemType.VERIFICATION, ['req-1'], prisma);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          actorId: moderator.id,
          action: AdminAuditAction.VERIFICATION_APPROVE,
          entityType: AdminAuditEntity.VERIFICATION,
        }),
        prisma,
      );
      expect(events.named(VERIFICATION_EVENTS.decided)[0]?.payload).toEqual({
        requestId: 'req-1',
        userId: member.id,
        approved: true,
      });
    });

    it('rejects with a reason key and leaves the profile alone', async () => {
      await reviewService.review(moderator.id, 'req-1', ModerationDecision.REJECT, ' pose_mismatch ', meta);
      expect(prisma.verificationRequest.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'REJECTED', reason: 'pose_mismatch' }),
        }),
      );
      expect(prisma.profile.updateMany).not.toHaveBeenCalled();
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: AdminAuditAction.VERIFICATION_REJECT }),
        prisma,
      );
    });

    it('REASON_REQUIRED for a reject without a known reason key', async () => {
      await expect(
        reviewService.review(moderator.id, 'req-1', ModerationDecision.REJECT, null, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.REASON_REQUIRED,
      });
      await expect(
        reviewService.review(moderator.id, 'req-1', ModerationDecision.REJECT, 'ugly', meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.REASON_REQUIRED,
      });
    });

    it('NOT_FOUND, ALREADY_RESOLVED for a decided request or a lost race, CLAIMED from the claim check', async () => {
      prisma.verificationRequest.findUnique.mockResolvedValueOnce(null);
      await expect(
        reviewService.review(moderator.id, 'x', ModerationDecision.APPROVE, null, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_FOUND,
      });
      prisma.verificationRequest.findUnique.mockResolvedValueOnce({ ...pending, status: 'APPROVED' });
      await expect(
        reviewService.review(moderator.id, 'req-1', ModerationDecision.APPROVE, null, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_RESOLVED,
      });
      prisma.verificationRequest.updateMany.mockResolvedValueOnce({ count: 0 });
      await expect(
        reviewService.review(moderator.id, 'req-1', ModerationDecision.APPROVE, null, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_RESOLVED,
      });
      const claimed = Object.assign(new Error('claimed'), { code: ModerationErrorCode.CLAIMED });
      claims.assertFree.mockRejectedValueOnce(claimed);
      await expect(
        reviewService.review(moderator.id, 'req-1', ModerationDecision.APPROVE, null, meta),
      ).rejects.toBe(claimed);
    });
  });

  describe('automatic check (MOD-68)', () => {
    const pending = buildVerificationRequest({ id: 'req-1', userId: member.id, photoIds: ['p1'] });

    beforeEach(() => {
      config['moderation.faceVerification.autoApprove'] = true;
      prisma.verificationRequest.findUnique.mockResolvedValue(pending);
      prisma.photo.findMany.mockResolvedValue([buildPhoto({ id: 'p1' })]);
      prisma.verificationRequest.update.mockImplementation((async ({ data }: { data: object }) => ({
        ...pending,
        ...data,
      })) as never);
      prisma.verificationRequest.updateMany.mockResolvedValue({ count: 1 });
      prisma.verificationRequest.findUniqueOrThrow.mockResolvedValue({ ...pending, status: 'APPROVED' });
    });

    it('is off by default: every request waits for a moderator', async () => {
      delete config['moderation.faceVerification.autoApprove'];
      await decision.onSubmitted({ requestId: 'req-1' });
      expect(provider.verify).not.toHaveBeenCalled();
    });

    it('approves with method AUTOMATIC and no moderator at exactly one face and similarity ≥ 95', async () => {
      provider.verify.mockResolvedValue({ provider: 'stub', faces: 1, similarity: 95 });

      await decision.onSubmitted({ requestId: 'req-1' });

      expect(prisma.verificationRequest.update).toHaveBeenCalledWith({
        where: { id: 'req-1' },
        data: { provider: 'stub', similarity: 95, faceCount: 1 },
      });
      expect(prisma.verificationRequest.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'APPROVED',
            method: VerificationMethod.AUTOMATIC,
            reviewedById: null,
          }),
        }),
      );
      expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ actorId: null }), prisma);
    });

    it.each([
      ['two faces', { faces: 2, similarity: 99 }],
      ['no face', { faces: 0, similarity: 0 }],
      ['low similarity', { faces: 1, similarity: 94.9 }],
    ])('leaves the request pending on %s (never rejects)', async (_name, result) => {
      provider.verify.mockResolvedValue({ provider: 'stub', ...result });
      await decision.onSubmitted({ requestId: 'req-1' });
      expect(prisma.verificationRequest.updateMany).not.toHaveBeenCalled();
    });

    it('uses VERIFICATION_AUTO_APPROVE_AT when set', async () => {
      config['moderation.faceVerification.autoApproveAt'] = 80;
      provider.verify.mockResolvedValue({ provider: 'stub', faces: 1, similarity: 85 });
      await decision.onSubmitted({ requestId: 'req-1' });
      expect(prisma.verificationRequest.updateMany).toHaveBeenCalled();
    });

    it('fails closed to manual on a provider error', async () => {
      jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      provider.verify.mockRejectedValue(new Error('rekognition down'));
      await expect(decision.onSubmitted({ requestId: 'req-1' })).resolves.toBeUndefined();
      expect(prisma.verificationRequest.updateMany).not.toHaveBeenCalled();
    });

    it('skips a request no longer pending or with no approved reference left', async () => {
      prisma.verificationRequest.findUnique.mockResolvedValueOnce({ ...pending, status: 'APPROVED' });
      await decision.onSubmitted({ requestId: 'req-1' });
      prisma.photo.findMany.mockResolvedValueOnce([]);
      await decision.onSubmitted({ requestId: 'req-1' });
      expect(provider.verify).not.toHaveBeenCalled();
    });
  });

  describe('retention (MOD-67)', () => {
    it('drops stale STARTED requests and deletes selfies 30 days after the decision, keeping the row', async () => {
      const due = buildVerificationRequest({
        id: 'old',
        status: 'APPROVED',
        decidedAt: new Date(TEST_NOW.getTime() - 31 * DAY_MS),
      });
      prisma.verificationRequest.findMany.mockResolvedValue([due]);

      await service.purgeSelfies();

      expect(prisma.verificationRequest.deleteMany).toHaveBeenCalledWith({
        where: {
          status: VerificationStatus.STARTED,
          createdAt: { lt: new Date(TEST_NOW.getTime() - 24 * HOUR_MS) },
        },
      });
      expect(prisma.verificationRequest.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: { in: ['APPROVED', 'REJECTED'] },
            selfieDeletedAt: null,
            decidedAt: { lt: new Date(TEST_NOW.getTime() - 30 * DAY_MS) },
          },
        }),
      );
      expect(s3.deleteObject).toHaveBeenCalledWith(due.storageKey, due.bucket);
      expect(files.release).toHaveBeenCalledWith(due.fileId);
      expect(prisma.verificationRequest.updateMany).toHaveBeenCalledWith({
        where: { id: 'old', selfieDeletedAt: null },
        data: { selfieDeletedAt: TEST_NOW },
      });
    });

    it('the account purge deletes every selfie and request of the member', async () => {
      prisma.verificationRequest.findMany.mockResolvedValue([
        buildVerificationRequest({ userId: member.id }),
      ]);
      await service.onPurged({ userId: member.id } as never);
      expect(s3.deleteObject).toHaveBeenCalledTimes(1);
      expect(prisma.verificationRequest.deleteMany).toHaveBeenCalledWith({ where: { userId: member.id } });
    });

    it('logs and swallows purge failures', async () => {
      const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
      prisma.verificationRequest.deleteMany.mockRejectedValue(new Error('db down'));
      prisma.verificationRequest.findMany.mockRejectedValue(new Error('db down'));
      await expect(service.purgeSelfies()).resolves.toBeUndefined();
      await expect(service.onPurged({ userId: member.id } as never)).resolves.toBeUndefined();
      expect(log).toHaveBeenCalledTimes(2);
    });
  });
});
