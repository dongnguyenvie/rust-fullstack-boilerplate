import {
  ModerationDecision,
  ModerationErrorCode,
  ModerationPriority,
  PhotoModerationStatus,
  PhotoReviewKind,
  PhotoReviewStatus,
  QueueItemType,
  ReportReason,
  UserFlagType,
} from '@repo/core';
import type { PhotoReview } from '@core/prisma/generated';
import { jobId, QUEUES } from '@jobs/contracts';
import { ModerationProducer } from '@jobs/producers';
import {
  buildPhoto,
  buildPhotoReview,
  createConfigFake,
  createEventsSpy,
  createPrismaMock,
  createQueueFake,
  TEST_NOW,
  uuid,
  type PrismaMock,
} from '@test/index';
import { PHOTO_EVENTS, VIDEO_EVENTS } from '@modules/photos';
import { SAFETY_EVENTS } from '@modules/safety';
import { MODERATION_EVENTS } from '../moderation.events';
import { SCREENING_REASONS } from '../moderation.constants';
import { decodeOffset, encodeOffset } from '../moderation.cursor';
import type { PhotoScreeningProvider } from '../providers/photo-screening.provider';
import type { VideoScreeningProvider } from '../providers/video-screening.provider';
import { PhotoDecisionService } from './photo-decision.service';
import { PhotoReviewQueueService } from './photo-review-queue.service';
import { PhotoScreeningIntakeService } from './photo-screening-intake.service';
import { PhotoScreeningService } from './photo-screening.service';
import { RejectedPhotosService } from './rejected-photos.service';

jest.mock('@modules/photos/photo-image', () => ({
  normalizeOriginal: jest.fn(),
  screeningJpeg: jest.fn(),
  dHash: jest.fn(),
  hammingDistance: jest.requireActual('@modules/photos/photo-image').hammingDistance,
}));
const image = jest.requireMock('@modules/photos/photo-image') as Record<
  'normalizeOriginal' | 'screeningJpeg' | 'dHash',
  jest.Mock
>;

const PHASH = '0f0f0f0f0f0f0f0f';

const label = (name: string, confidence: number, parent = '') => ({ name, parent, confidence });

describe('PhotoScreeningService', () => {
  let prisma: PrismaMock;
  let events: ReturnType<typeof createEventsSpy>;
  let queue: ReturnType<typeof createQueueFake>;
  let s3: Record<
    'getObjectBytes' | 'putObject' | 'copyObject' | 'deleteObject' | 'createPresignedDownloadUrl',
    jest.Mock
  >;
  let audit: { record: jest.Mock };
  let chats: { resolvePhoto: jest.Mock };
  let flags: { raise: jest.Mock };
  let photos: { removeRejected: jest.Mock };
  let videos: { removeRejected: jest.Mock };
  let claims: { claimsFor: jest.Mock; assertFree: jest.Mock; drop: jest.Mock };
  let provider: { name: string; screen: jest.Mock };
  let videoProvider: { name: string; screen: jest.Mock };
  let screening: { rejectAt?: number; reviewAt?: number; rejectLabels: string[] };
  let service: PhotoScreeningService;
  let intake: PhotoScreeningIntakeService;
  let reviewQueue: PhotoReviewQueueService;
  let rejectedPhotos: RejectedPhotosService;

  beforeEach(() => {
    prisma = createPrismaMock();
    events = createEventsSpy();
    queue = createQueueFake();
    s3 = {
      getObjectBytes: jest.fn().mockResolvedValue(Buffer.from('raw')),
      putObject: jest.fn().mockResolvedValue(undefined),
      copyObject: jest.fn().mockResolvedValue(undefined),
      deleteObject: jest.fn().mockResolvedValue(undefined),
      createPresignedDownloadUrl: jest.fn().mockResolvedValue({ url: 'https://s3.test/get' }),
    };
    audit = { record: jest.fn() };
    chats = { resolvePhoto: jest.fn() };
    flags = { raise: jest.fn() };
    photos = { removeRejected: jest.fn() };
    videos = { removeRejected: jest.fn() };
    claims = { claimsFor: jest.fn().mockResolvedValue(new Map()), assertFree: jest.fn(), drop: jest.fn() };
    provider = { name: 'rekognition', screen: jest.fn() };
    videoProvider = { name: 'rekognition-video', screen: jest.fn() };
    screening = { rejectLabels: [] };
    image.normalizeOriginal.mockResolvedValue({
      bytes: Buffer.from('clean'),
      contentType: 'image/jpeg',
      width: 800,
      height: 1000,
      changed: false,
    });
    image.screeningJpeg.mockResolvedValue(Buffer.from('jpeg'));
    image.dHash.mockResolvedValue(PHASH);
    prisma.photoReview.findMany.mockResolvedValue([]);
    prisma.photoReview.update.mockImplementation((async ({ data }: { data: Partial<PhotoReview> }) => ({
      ...buildPhotoReview(),
      ...data,
    })) as never);
    prisma.photoReview.create.mockImplementation((async ({ data }: { data: Partial<PhotoReview> }) =>
      buildPhotoReview({ ...data, id: 'review-1' })) as never);

    rejectedPhotos = new RejectedPhotosService(prisma, s3 as never, photos as never, videos as never);
    const decisions = new PhotoDecisionService(
      prisma,
      events,
      audit as never,
      chats as never,
      flags as never,
      claims as never,
      rejectedPhotos,
    );
    service = new PhotoScreeningService(
      prisma,
      createConfigFake({ 'moderation.photoScreening': screening }),
      s3 as never,
      decisions,
      provider as PhotoScreeningProvider,
      videoProvider as VideoScreeningProvider,
    );
    intake = new PhotoScreeningIntakeService(
      prisma,
      provider as PhotoScreeningProvider,
      videoProvider as VideoScreeningProvider,
      new ModerationProducer(queue as never),
    );
    reviewQueue = new PhotoReviewQueueService(prisma, s3 as never, claims as never, decisions);
  });

  /** The data of the decision `photoReview.update` (the one that sets a status; MOD-7 writes the held key after it). */
  const decided = () =>
    prisma.photoReview.update.mock.calls
      .map(([arg]) => arg.data as Partial<PhotoReview>)
      .filter((d) => 'status' in d)
      .at(-1)!;

  describe('intake', () => {
    it('MOD-3: a pending profile photo gets a screening row and a job keyed by the review id', async () => {
      await intake.onPhotoUploaded({
        photoId: 'p1',
        userId: 'u1',
        fileId: 'f1',
        storageKey: 'k',
        bucket: 'b',
        moderationStatus: PhotoModerationStatus.PENDING,
      });
      expect(prisma.photoReview.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          kind: PhotoReviewKind.PROFILE,
          photoId: 'p1',
          userId: 'u1',
          provider: 'rekognition',
          priority: ModerationPriority.NORMAL,
        }),
      });
      expect(queue.jobs).toEqual([
        {
          name: QUEUES.moderation.jobs.photoScreening,
          data: { reviewId: 'review-1' },
          opts: { jobId: jobId(QUEUES.moderation.jobs.photoScreening, 'review-1'), priority: 10 },
        },
      ]);
    });

    it('MOD-3: an upload that is not pending is not screened', async () => {
      await intake.onPhotoUploaded({
        photoId: 'p1',
        userId: 'u1',
        fileId: 'f1',
        storageKey: 'k',
        bucket: 'b',
        moderationStatus: PhotoModerationStatus.APPROVED,
      });
      expect(prisma.photoReview.create).not.toHaveBeenCalled();
      expect(queue.jobs).toHaveLength(0);
    });

    it('MOD-71: a profile video is screened by the video provider', async () => {
      await intake.onVideoUploaded({ videoId: 'v1', userId: 'u1', storageKey: 'k', bucket: 'b' });
      expect(prisma.photoReview.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          kind: PhotoReviewKind.VIDEO,
          videoId: 'v1',
          provider: 'rekognition-video',
        }),
      });
      expect(queue.jobs).toHaveLength(1);
    });

    it('swallows an intake failure (the sweep picks the photo up)', async () => {
      prisma.photoReview.create.mockRejectedValue(new Error('db down'));
      await expect(
        intake.onVideoUploaded({ videoId: 'v1', userId: 'u1', storageKey: 'k', bucket: 'b' }),
      ).resolves.toBeUndefined();
    });

    it('MOD-10: an inappropriate_photos report re-screens every approved photo and the video at urgent', async () => {
      prisma.photo.findMany.mockResolvedValue([
        buildPhoto({ id: 'p1', userId: 'u2' }),
        buildPhoto({ id: 'p2', userId: 'u2' }),
      ]);
      prisma.profileVideo.findFirst.mockResolvedValue({
        id: 'v1',
        userId: 'u2',
        storageKey: 'vk',
        bucket: 'b',
      } as never);
      await intake.onReported({
        reportId: 'r1',
        reporterId: 'u1',
        reportedId: 'u2',
        reasons: [ReportReason.INAPPROPRIATE_PHOTOS],
      } as never);
      expect(prisma.photo.findMany).toHaveBeenCalledWith({
        where: { userId: 'u2', deletedAt: null, moderationStatus: PhotoModerationStatus.APPROVED },
      });
      expect(prisma.photoReview.create).toHaveBeenCalledTimes(3);
      for (const [{ data }] of prisma.photoReview.create.mock.calls)
        expect(data.priority).toBe(ModerationPriority.URGENT);
      expect(queue.jobs.map((j) => j.opts?.priority)).toEqual([1, 1, 1]);
    });

    it('MOD-10: a report for another reason re-screens nothing', async () => {
      await intake.onReported({ reportedId: 'u2', reasons: [ReportReason.HARASSMENT] } as never);
      expect(prisma.photo.findMany).not.toHaveBeenCalled();
    });

    it('listens to the photo, video and report events', () => {
      const listened = (method: keyof PhotoScreeningIntakeService) =>
        Reflect.getMetadata(
          'EVENT_LISTENER_METADATA',
          PhotoScreeningIntakeService.prototype[method] as object,
        )?.[0]?.event;
      expect(listened('onPhotoUploaded')).toBe(PHOTO_EVENTS.uploaded);
      expect(listened('onVideoUploaded')).toBe(VIDEO_EVENTS.uploaded);
      expect(listened('onReported')).toBe(SAFETY_EVENTS.reported);
    });
  });

  describe('classify (MOD-4, MOD-29)', () => {
    it('MOD-4: rejects a reject label at 90 or more', () => {
      expect(service.classify([label('Explicit Nudity', 90)])).toEqual({
        status: PhotoReviewStatus.REJECTED,
        reason: 'Explicit Nudity',
      });
      expect(service.classify([label('Violence', 97), label('Explicit Nudity', 92)])).toEqual({
        status: PhotoReviewStatus.REJECTED,
        reason: 'Violence',
      });
    });

    it('MOD-4: any label between 50 and 90 waits for a moderator', () => {
      expect(service.classify([label('Explicit Nudity', 89.9)])).toEqual({
        status: PhotoReviewStatus.NEEDS_REVIEW,
        reason: 'Explicit Nudity',
      });
      expect(service.classify([label('Suggestive', 50)])).toEqual({
        status: PhotoReviewStatus.NEEDS_REVIEW,
        reason: 'Suggestive',
      });
      expect(service.classify([label('Suggestive', 99)])).toEqual({
        status: PhotoReviewStatus.NEEDS_REVIEW,
        reason: 'Suggestive',
      });
    });

    it('MOD-4: below 50 or no labels approves', () => {
      expect(service.classify([])).toEqual({ status: PhotoReviewStatus.APPROVED, reason: null });
      expect(service.classify([label('Suggestive', 49)])).toEqual({
        status: PhotoReviewStatus.APPROVED,
        reason: null,
      });
    });

    it('MOD-4: decides on top-level labels when there are any', () => {
      expect(service.classify([label('Suggestive', 60), label('Explicit Nudity', 99, 'Suggestive')])).toEqual(
        {
          status: PhotoReviewStatus.NEEDS_REVIEW,
          reason: 'Suggestive',
        },
      );
      // Only child labels: they are considered.
      expect(service.classify([label('Explicit Nudity', 99, 'Explicit')])).toEqual({
        status: PhotoReviewStatus.REJECTED,
        reason: 'Explicit Nudity',
      });
    });

    it('MOD-29: thresholds and reject labels come from configuration', () => {
      screening.rejectAt = 70;
      screening.reviewAt = 30;
      screening.rejectLabels = ['Suggestive'];
      expect(service.classify([label('Suggestive', 75)])).toEqual({
        status: PhotoReviewStatus.REJECTED,
        reason: 'Suggestive',
      });
      expect(service.classify([label('Explicit Nudity', 95)])).toEqual({
        status: PhotoReviewStatus.NEEDS_REVIEW,
        reason: 'Explicit Nudity',
      });
      expect(service.classify([label('Drugs', 35)])).toEqual({
        status: PhotoReviewStatus.NEEDS_REVIEW,
        reason: 'Drugs',
      });
    });
  });

  describe('run', () => {
    const screen = (review: PhotoReview, position = 3) => {
      prisma.photoReview.findUnique.mockResolvedValue(review);
      prisma.photo.findUnique.mockResolvedValue({
        position,
        deletedAt: null,
        moderationStatus: PhotoModerationStatus.PENDING,
      } as never);
    };

    it('does nothing for a review that is gone or already decided', async () => {
      prisma.photoReview.findUnique.mockResolvedValue(
        buildPhotoReview({ status: PhotoReviewStatus.APPROVED }),
      );
      await service.run('r1', false);
      prisma.photoReview.findUnique.mockResolvedValue(null);
      await service.run('r1', false);
      expect(provider.screen).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('MOD-3, MOD-4: approves a clean photo, stores labels and hash, and makes the photo visible', async () => {
      const review = buildPhotoReview();
      screen(review);
      provider.screen.mockResolvedValue({
        provider: 'rekognition',
        labels: [label('Suggestive', 20)],
        faces: null,
      });
      await service.run(review.id, false);

      expect(provider.screen).toHaveBeenCalledWith({
        storageKey: review.storageKey,
        bucket: review.bucket,
        bytes: Buffer.from('jpeg'),
        detectFaces: false,
      });
      expect(decided()).toMatchObject({
        status: PhotoReviewStatus.APPROVED,
        reason: null,
        phash: PHASH,
        topConfidence: 20,
        faceCount: null,
      });
      expect(prisma.photo.updateMany).toHaveBeenCalledWith({
        where: { id: review.photoId, deletedAt: null },
        data: {
          moderationStatus: PhotoModerationStatus.APPROVED,
          rejectionReason: null,
          moderatedAt: expect.any(Date),
        },
      });
      expect(claims.drop).toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
      expect(events.named(MODERATION_EVENTS.photoDecided)[0]!.payload).toMatchObject({
        reviewId: review.id,
        status: PhotoReviewStatus.APPROVED,
        automatic: true,
      });
    });

    it('MOD-91: rewrites the original in place when normalizing changed it', async () => {
      const review = buildPhotoReview();
      screen(review);
      image.normalizeOriginal.mockResolvedValue({
        bytes: Buffer.from('rewritten'),
        contentType: 'image/jpeg',
        width: 640,
        height: 800,
        changed: true,
      });
      provider.screen.mockResolvedValue({ provider: 'rekognition', labels: [], faces: null });
      await service.run(review.id, false);
      expect(s3.putObject).toHaveBeenCalledWith(
        review.storageKey,
        Buffer.from('rewritten'),
        'image/jpeg',
        review.bucket,
      );
      expect(prisma.photo.updateMany).toHaveBeenCalledWith({
        where: { id: review.photoId, storageKey: review.storageKey },
        data: { contentType: 'image/jpeg', sizeBytes: 'rewritten'.length, width: 640, height: 800 },
      });
    });

    it('MOD-4: a rejected photo is marked rejected with the label as reason', async () => {
      const review = buildPhotoReview();
      screen(review);
      provider.screen.mockResolvedValue({
        provider: 'rekognition',
        labels: [label('Explicit Nudity', 99)],
        faces: null,
      });
      prisma.photoReview.count.mockResolvedValue(1);
      await service.run(review.id, false);
      expect(decided()).toMatchObject({
        status: PhotoReviewStatus.REJECTED,
        reason: 'Explicit Nudity',
        topConfidence: 99,
      });
      expect(prisma.photo.updateMany).toHaveBeenCalledWith({
        where: { id: review.photoId, deletedAt: null },
        data: {
          moderationStatus: PhotoModerationStatus.REJECTED,
          rejectionReason: 'Explicit Nudity',
          moderatedAt: expect.any(Date),
        },
      });
    });

    it('MOD-7: a rejection copies the image under moderation/rejected/<review id>', async () => {
      const review = buildPhotoReview({ id: 'rev-7' });
      screen(review);
      provider.screen.mockResolvedValue({
        provider: 'rekognition',
        labels: [label('Violence', 95)],
        faces: null,
      });
      prisma.photoReview.update.mockImplementation((async ({ data }: { data: Partial<PhotoReview> }) => ({
        ...review,
        ...data,
      })) as never);
      await service.run(review.id, false);
      expect(s3.copyObject).toHaveBeenCalledWith(
        review.storageKey,
        review.bucket,
        'moderation/rejected/rev-7',
        review.bucket,
      );
      expect(prisma.photoReview.update).toHaveBeenCalledWith({
        where: { id: 'rev-7' },
        data: { heldKey: 'moderation/rejected/rev-7', heldBucket: review.bucket },
      });
    });

    it('MOD-9: three automatic rejections in 24 h flag the member', async () => {
      const review = buildPhotoReview();
      screen(review);
      provider.screen.mockResolvedValue({
        provider: 'rekognition',
        labels: [label('Violence', 95)],
        faces: null,
      });
      prisma.photoReview.count.mockResolvedValue(3);
      await service.run(review.id, false);
      expect(prisma.photoReview.count).toHaveBeenCalledWith({
        where: expect.objectContaining({
          userId: review.userId,
          status: PhotoReviewStatus.REJECTED,
          reviewedById: null,
        }),
      });
      expect(flags.raise).toHaveBeenCalledWith(
        review.userId,
        UserFlagType.PHOTO_REJECTIONS,
        ModerationPriority.NORMAL,
        { rejections: 3 },
      );
    });

    it('MOD-9: two automatic rejections do not flag', async () => {
      const review = buildPhotoReview();
      screen(review);
      provider.screen.mockResolvedValue({
        provider: 'rekognition',
        labels: [label('Violence', 95)],
        faces: null,
      });
      prisma.photoReview.count.mockResolvedValue(2);
      await service.run(review.id, false);
      expect(flags.raise).not.toHaveBeenCalled();
    });

    it('MOD-9: a re-upload close to a rejected photo is rejected without calling the provider', async () => {
      const review = buildPhotoReview();
      screen(review);
      // 4 bits differ: within the 10-bit distance.
      prisma.photoReview.findMany.mockResolvedValue([{ phash: '0f0f0f0f0f0f0f00' }] as never);
      await service.run(review.id, false);
      expect(provider.screen).not.toHaveBeenCalled();
      expect(decided()).toMatchObject({
        status: PhotoReviewStatus.REJECTED,
        reason: SCREENING_REASONS.reupload,
        phash: PHASH,
      });
    });

    it('MOD-9: a hash far from every rejected photo goes to the provider', async () => {
      const review = buildPhotoReview();
      screen(review);
      prisma.photoReview.findMany.mockResolvedValue([{ phash: 'f0f0f0f0f0f0f0f0' }] as never);
      provider.screen.mockResolvedValue({ provider: 'rekognition', labels: [], faces: null });
      await service.run(review.id, false);
      expect(provider.screen).toHaveBeenCalled();
      expect(decided().status).toBe(PhotoReviewStatus.APPROVED);
    });

    it('MOD-5: a main photo without a face waits for a moderator with reason no_face', async () => {
      const review = buildPhotoReview();
      screen(review, 0);
      provider.screen.mockResolvedValue({ provider: 'rekognition', labels: [], faces: 0 });
      await service.run(review.id, false);
      expect(provider.screen).toHaveBeenCalledWith(expect.objectContaining({ detectFaces: true }));
      expect(decided()).toMatchObject({
        status: PhotoReviewStatus.NEEDS_REVIEW,
        reason: SCREENING_REASONS.noFace,
        faceCount: 0,
      });
      // NEEDS_REVIEW leaves the photo itself pending (PRO-24).
      expect(prisma.photo.updateMany).not.toHaveBeenCalled();
      expect(claims.drop).not.toHaveBeenCalled();
    });

    it('MOD-5: a label rejection wins over the missing face', async () => {
      const review = buildPhotoReview();
      screen(review, 0);
      provider.screen.mockResolvedValue({
        provider: 'rekognition',
        labels: [label('Explicit Nudity', 99)],
        faces: 0,
      });
      await service.run(review.id, false);
      expect(decided()).toMatchObject({ status: PhotoReviewStatus.REJECTED, reason: 'Explicit Nudity' });
    });

    it('MOD-5: faces are not checked for chat photos', async () => {
      const review = buildPhotoReview({ kind: PhotoReviewKind.CHAT, photoId: null, messageId: 'm1' });
      screen(review, 0);
      provider.screen.mockResolvedValue({ provider: 'rekognition', labels: [], faces: null });
      await service.run(review.id, false);
      expect(provider.screen).toHaveBeenCalledWith(expect.objectContaining({ detectFaces: false }));
      expect(chats.resolvePhoto).toHaveBeenCalledWith('m1', true);
    });

    it('MOD-6: a provider failure throws while retries remain', async () => {
      const review = buildPhotoReview();
      screen(review);
      provider.screen.mockRejectedValue(new Error('throttled'));
      await expect(service.run(review.id, false)).rejects.toThrow('throttled');
      expect(prisma.photoReview.update).not.toHaveBeenCalled();
    });

    it('MOD-6: on the last attempt a provider failure fails closed to needs_review', async () => {
      const review = buildPhotoReview();
      screen(review);
      provider.screen.mockRejectedValue(new Error('throttled'));
      await service.run(review.id, true);
      expect(decided()).toMatchObject({
        status: PhotoReviewStatus.NEEDS_REVIEW,
        reason: SCREENING_REASONS.failed,
      });
      expect(prisma.photo.updateMany).not.toHaveBeenCalled();
    });

    it('MOD-6: a storage read error retries, and on the last attempt screening goes on without bytes', async () => {
      const review = buildPhotoReview();
      screen(review);
      s3.getObjectBytes.mockRejectedValue(new Error('no such key'));
      await expect(service.run(review.id, false)).rejects.toThrow('no such key');

      provider.screen.mockResolvedValue({ provider: 'rekognition', labels: [], faces: null });
      await service.run(review.id, true);
      expect(provider.screen).toHaveBeenCalledWith(expect.objectContaining({ bytes: undefined }));
      expect(decided()).toMatchObject({ status: PhotoReviewStatus.APPROVED, phash: null });
    });

    it('MOD-71: a video goes to the video provider and updates the video, without the face check or hash', async () => {
      const review = buildPhotoReview({ kind: PhotoReviewKind.VIDEO, photoId: null, videoId: 'v1' });
      prisma.photoReview.findUnique.mockResolvedValue(review);
      videoProvider.screen.mockResolvedValue({
        provider: 'rekognition',
        labels: [label('Explicit Nudity', 93)],
        faces: null,
      });
      await service.run(review.id, false);
      expect(videoProvider.screen).toHaveBeenCalledWith({
        storageKey: review.storageKey,
        bucket: review.bucket,
      });
      expect(provider.screen).not.toHaveBeenCalled();
      expect(s3.getObjectBytes).not.toHaveBeenCalled();
      expect(prisma.profileVideo.updateMany).toHaveBeenCalledWith({
        where: { id: 'v1', deletedAt: null },
        data: {
          moderationStatus: PhotoModerationStatus.REJECTED,
          rejectionReason: 'Explicit Nudity',
          moderatedAt: expect.any(Date),
        },
      });
    });

    it('MOD-71, MOD-6: a video provider failure throws, then fails closed on the last attempt', async () => {
      const review = buildPhotoReview({ kind: PhotoReviewKind.VIDEO, photoId: null, videoId: 'v1' });
      prisma.photoReview.findUnique.mockResolvedValue(review);
      videoProvider.screen.mockRejectedValue(new Error('timed out'));
      await expect(service.run(review.id, false)).rejects.toThrow('timed out');
      await service.run(review.id, true);
      expect(decided()).toMatchObject({
        status: PhotoReviewStatus.NEEDS_REVIEW,
        reason: SCREENING_REASONS.failed,
      });
    });
  });

  describe('photoQueue (MOD-12, MOD-13)', () => {
    const queued = (o: Partial<PhotoReview> = {}) =>
      buildPhotoReview({ status: PhotoReviewStatus.NEEDS_REVIEW, ...o });

    it('MOD-13: lists NEEDS_REVIEW only, urgent first then oldest first, with a stable tie-break', async () => {
      await reviewQueue.photoQueue();
      expect(prisma.photoReview.findMany).toHaveBeenCalledWith({
        where: { status: PhotoReviewStatus.NEEDS_REVIEW },
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
        skip: 0,
        take: 21,
      });
    });

    it('MOD-13: an empty queue is an empty page', async () => {
      await expect(reviewQueue.photoQueue()).resolves.toEqual({
        data: [],
        pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: null, endCursor: null },
      });
      expect(prisma.photoReview.groupBy).not.toHaveBeenCalled();
    });

    it('MOD-13: pages by offset cursor; page size is clamped to 1..100', async () => {
      prisma.photoReview.findMany.mockResolvedValue([queued(), queued(), queued()]);
      prisma.photoReview.groupBy.mockResolvedValue([] as never);
      const page = await reviewQueue.photoQueue(2, encodeOffset(4));
      expect(prisma.photoReview.findMany.mock.calls[0]![0]).toMatchObject({ skip: 4, take: 3 });
      expect(page.data).toHaveLength(2);
      expect(page.pageInfo).toEqual({
        hasNextPage: true,
        hasPreviousPage: true,
        startCursor: encodeOffset(4),
        endCursor: encodeOffset(6),
      });
      expect(decodeOffset(page.pageInfo.endCursor)).toBe(6);

      await reviewQueue.photoQueue(0, 'garbage');
      expect(prisma.photoReview.findMany.mock.calls[1]![0]).toMatchObject({ skip: 0, take: 2 });
      await reviewQueue.photoQueue(1000);
      expect(prisma.photoReview.findMany.mock.calls[2]![0]).toMatchObject({ take: 101 });
    });

    it("MOD-13: each item carries the owner's rejection count, a short-lived image URL (held copy first) and labels", async () => {
      const a = queued({
        userId: 'owner-a',
        priority: ModerationPriority.URGENT,
        labels: [label('Suggestive', 70)] as never,
      });
      const b = queued({ userId: 'owner-b', heldKey: 'held/b.jpg', heldBucket: 'held-bucket' });
      prisma.photoReview.findMany.mockResolvedValue([a, b]);
      prisma.photoReview.groupBy.mockResolvedValue([{ userId: 'owner-a', _count: { _all: 3 } }] as never);

      const { data } = await reviewQueue.photoQueue();

      expect(prisma.photoReview.groupBy).toHaveBeenCalledWith({
        by: ['userId'],
        where: { userId: { in: ['owner-a', 'owner-b'] }, status: PhotoReviewStatus.REJECTED },
        _count: { _all: true },
      });
      expect(data.map((d) => [d.id, d.ownerRejections, d.priority])).toEqual([
        [a.id, 3, ModerationPriority.URGENT],
        [b.id, 0, ModerationPriority.NORMAL],
      ]);
      expect(data[0]).toMatchObject({
        labels: [label('Suggestive', 70)],
        imageUrl: 'https://s3.test/get',
        claim: null,
      });
      expect(data[1]!.labels).toEqual([]);
      expect(s3.createPresignedDownloadUrl).toHaveBeenCalledWith({
        key: a.storageKey,
        bucket: a.bucket,
        expiresIn: 600,
      });
      expect(s3.createPresignedDownloadUrl).toHaveBeenCalledWith({
        key: 'held/b.jpg',
        bucket: 'held-bucket',
        expiresIn: 600,
      });
    });

    it('MOD-12: an item claimed by another moderator shows the claim', async () => {
      const row = queued();
      const claim = { adminId: 'mod-2', name: 'Mod Two', expiresAt: TEST_NOW };
      prisma.photoReview.findMany.mockResolvedValue([row]);
      prisma.photoReview.groupBy.mockResolvedValue([] as never);
      claims.claimsFor.mockResolvedValue(new Map([[row.id, claim]]));
      const { data } = await reviewQueue.photoQueue();
      expect(claims.claimsFor).toHaveBeenCalledWith(QueueItemType.PHOTO, [row.id]);
      expect(data[0]!.claim).toEqual(claim);
    });
  });

  describe('reviewPhoto', () => {
    const meta = { ip: '1.2.3.4', userAgent: 'jest' } as never;

    it('NOT_FOUND for an unknown review', async () => {
      prisma.photoReview.findUnique.mockResolvedValue(null);
      await expect(
        reviewQueue.reviewPhoto('a1', 'r1', ModerationDecision.APPROVE, null, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.NOT_FOUND,
      });
    });

    it('ALREADY_RESOLVED for a decided review', async () => {
      prisma.photoReview.findUnique.mockResolvedValue(
        buildPhotoReview({ status: PhotoReviewStatus.REJECTED }),
      );
      await expect(
        reviewQueue.reviewPhoto('a1', 'r1', ModerationDecision.APPROVE, null, meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.ALREADY_RESOLVED,
      });
    });

    it('REASON_REQUIRED for a rejection without a reason key', async () => {
      prisma.photoReview.findUnique.mockResolvedValue(
        buildPhotoReview({ status: PhotoReviewStatus.NEEDS_REVIEW }),
      );
      await expect(
        reviewQueue.reviewPhoto('a1', 'r1', ModerationDecision.REJECT, '  ', meta),
      ).rejects.toMatchObject({
        code: ModerationErrorCode.REASON_REQUIRED,
      });
    });

    it('MOD-12: refused while another moderator holds the item', async () => {
      prisma.photoReview.findUnique.mockResolvedValue(
        buildPhotoReview({ id: 'r1', status: PhotoReviewStatus.NEEDS_REVIEW }),
      );
      claims.assertFree.mockRejectedValue(new Error('CLAIMED'));
      await expect(
        reviewQueue.reviewPhoto('a1', 'r1', ModerationDecision.APPROVE, null, meta),
      ).rejects.toThrow('CLAIMED');
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('MOD-17: a moderator rejection is audited, held as evidence and does not count as automatic', async () => {
      const review = buildPhotoReview({ id: 'r1', status: PhotoReviewStatus.NEEDS_REVIEW });
      prisma.photoReview.findUnique.mockResolvedValue(review);
      prisma.photo.findUnique.mockResolvedValue({ moderationStatus: PhotoModerationStatus.PENDING } as never);
      prisma.photoReview.update.mockImplementation((async ({ data }: { data: Partial<PhotoReview> }) => ({
        ...review,
        ...data,
      })) as never);
      const item = await reviewQueue.reviewPhoto('a1', 'r1', ModerationDecision.REJECT, ' nudity ', meta);

      expect(prisma.photoReview.update).toHaveBeenCalledWith({
        where: { id: 'r1' },
        data: { heldKey: 'moderation/rejected/r1', heldBucket: review.bucket },
      });
      expect(decided()).toMatchObject({
        status: PhotoReviewStatus.REJECTED,
        reason: 'nudity',
        reviewedById: 'a1',
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ actorId: 'a1', entityId: review.photoId, actorIp: '1.2.3.4' }),
        prisma,
      );
      expect(flags.raise).not.toHaveBeenCalled();
      expect(prisma.photoReview.count).not.toHaveBeenCalled();
      expect(events.named(MODERATION_EVENTS.photoDecided)[0]!.payload).toMatchObject({ automatic: false });
      expect(item).toMatchObject({
        id: 'r1',
        status: PhotoReviewStatus.REJECTED,
        imageUrl: 'https://s3.test/get',
      });
    });
  });

  describe('purgeRejected (MOD-7)', () => {
    it('deletes the held copy and takes a still-rejected photo or video off the profile', async () => {
      prisma.photoReview.findMany.mockResolvedValue([
        buildPhotoReview({ id: 'r1', photoId: 'p1', heldKey: 'moderation/rejected/r1', heldBucket: 'held' }),
        buildPhotoReview({
          id: 'r2',
          kind: PhotoReviewKind.VIDEO,
          photoId: null,
          videoId: 'v1',
          heldKey: null,
        }),
      ]);
      prisma.photoReview.update.mockResolvedValue(buildPhotoReview());
      await rejectedPhotos.purgeRejected();
      expect(s3.deleteObject).toHaveBeenCalledTimes(1);
      expect(s3.deleteObject).toHaveBeenCalledWith('moderation/rejected/r1', 'held');
      expect(photos.removeRejected).toHaveBeenCalledWith('p1');
      expect(videos.removeRejected).toHaveBeenCalledWith('v1');
      expect(prisma.photoReview.update).toHaveBeenCalledWith({
        where: { id: 'r1' },
        data: { purgedAt: expect.any(Date) },
      });
      expect(prisma.photoReview.update).toHaveBeenCalledWith({
        where: { id: 'r2' },
        data: { purgedAt: expect.any(Date) },
      });
    });

    it('keeps going after one row fails and leaves that row for the next run', async () => {
      prisma.photoReview.findMany.mockResolvedValue([
        buildPhotoReview({ id: 'r1', heldKey: 'moderation/rejected/r1' }),
        buildPhotoReview({ id: 'r2', heldKey: 'moderation/rejected/r2' }),
      ]);
      s3.deleteObject.mockRejectedValueOnce(new Error('s3 down'));
      await rejectedPhotos.purgeRejected();
      expect(prisma.photoReview.update).toHaveBeenCalledTimes(1);
      expect(prisma.photoReview.update).toHaveBeenCalledWith({
        where: { id: 'r2' },
        data: { purgedAt: expect.any(Date) },
      });
    });
  });

  describe('sweepStuck (MOD-3)', () => {
    it('re-adds a screening whose job was lost or failed, and leaves a live job alone', async () => {
      prisma.photoReview.findMany.mockResolvedValueOnce([
        { id: 'lost', priority: ModerationPriority.NORMAL },
        { id: 'failed', priority: ModerationPriority.URGENT },
        { id: 'live', priority: ModerationPriority.NORMAL },
      ] as never);
      prisma.photo.findMany.mockResolvedValue([]);
      prisma.profileVideo.findMany.mockResolvedValue([]);
      const failed = { getState: jest.fn().mockResolvedValue('failed'), remove: jest.fn() };
      const live = { getState: jest.fn().mockResolvedValue('waiting'), remove: jest.fn() };
      queue.getJob.mockImplementation((async (id: string) =>
        id.endsWith('failed') ? failed : id.endsWith('live') ? live : undefined) as never);

      await intake.sweepStuck();
      expect(failed.remove).toHaveBeenCalled();
      expect(live.remove).not.toHaveBeenCalled();
      expect(queue.jobs.map((j) => j.data)).toEqual([{ reviewId: 'lost' }, { reviewId: 'failed' }]);
      expect(queue.jobs[1]!.opts?.priority).toBe(1);
    });

    it('screens pending photos and videos that never got a review row', async () => {
      prisma.photoReview.findMany
        .mockResolvedValueOnce([]) // stuck screenings
        .mockResolvedValueOnce([{ photoId: 'p1' }] as never) // photos already reviewed
        .mockResolvedValueOnce([] as never); // videos already reviewed
      prisma.photo.findMany.mockResolvedValue([
        { id: 'p1', userId: 'u1', storageKey: 'k1', bucket: 'b' },
        { id: 'p2', userId: 'u1', storageKey: 'k2', bucket: 'b' },
      ] as never);
      prisma.profileVideo.findMany.mockResolvedValue([
        { id: 'v1', userId: 'u1', storageKey: 'vk', bucket: 'b' },
      ] as never);
      await intake.sweepStuck();
      const created = prisma.photoReview.create.mock.calls.map(([{ data }]) => data.photoId ?? data.videoId);
      expect(created).toEqual(['p2', 'v1']);
      expect(queue.jobs).toHaveLength(2);
    });
  });
});
