import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ModerationErrorCode,
  DAY_MS,
  HOUR_MS,
  PhotoModerationStatus,
  ReportReason,
  ModerationPriority,
  UserFlagType,
  ModerationDecision,
  PhotoReviewKind,
  PhotoReviewStatus,
  QueueItemType,
} from '@repo/core';
import type { IAppConfig } from '@core/config/configuration';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { Queue } from 'bullmq';
import type { PhotoReview, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import { storageKeys } from '@core/s3/storage-keys';
import { jobId } from '@queue/core';
import { MODERATION_JOBS, MODERATION_QUEUE, type ModerationJob } from '../jobs/moderation.jobs';
import type { ClientMeta } from '@core/auth/session.service';
import { CHAT_EVENTS, type ChatPhotoPendingEvent } from '@modules/chats/chats.events';
import { ChatsService } from '@modules/chats/chats.service';
import { dHash, hammingDistance, normalizeOriginal, screeningJpeg } from '@modules/photos/photo-image';
import {
  PHOTO_EVENTS,
  VIDEO_EVENTS,
  type PhotoUploadedEvent,
  type VideoUploadedEvent,
} from '@modules/photos/photos.events';
import { PhotosService } from '@modules/photos/photos.service';
import { ProfileVideosService } from '@modules/photos/services/profile-videos.service';
import { SafetyFlagsService } from '@modules/safety/services/safety-flags.service';
import { SAFETY_EVENTS, type ReportedEvent } from '@modules/safety/safety.events';
import { AdminAuditService } from '@core/audit/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
import { AdminPhotoQueueOutput } from '../dtos/admin-photo-queue.output';
import { PhotoQueueItem } from '../dtos/moderation.dto';
import { ModerationError } from '../moderation.errors';
import { MODERATION_RULES, SCREENING_DEFAULTS, SCREENING_REASONS } from '../moderation.constants';
import { MODERATION_EVENTS, type PhotoDecidedEvent } from '../moderation.events';
import { decodeOffset, encodeOffset } from '../moderation.cursor';
import {
  PHOTO_SCREENING_PROVIDER,
  type PhotoScreeningProvider,
  type ScreeningLabel,
} from '../providers/photo-screening.provider';
import { VIDEO_SCREENING_PROVIDER, type VideoScreeningProvider } from '../providers/video-screening.provider';
import { QueueClaimsService } from './queue-claims.service';

/** A screening younger than this is left to the normal path before the sweep steps in. */
const SWEEP_MIN_AGE_MS = 60 * 1000;

interface ScreeningTarget {
  kind: PhotoReviewKind;
  userId: string;
  photoId?: string | null;
  messageId?: string | null;
  videoId?: string | null;
  storageKey: string;
  bucket: string;
}

interface Outcome {
  status: PhotoReviewStatus.APPROVED | PhotoReviewStatus.NEEDS_REVIEW | PhotoReviewStatus.REJECTED;
  reason: string | null;
}

/** What the job learned from the stored bytes before screening. */
interface Prepared {
  /** EXIF-free JPEG of at most 2048 px for the provider; undefined when the image could not be decoded. */
  bytes?: Buffer;
  phash: string | null;
}

/**
 * The photo pipeline (MOD-1..11): every profile and chat photo is screened by
 * the configured provider in the `moderation` queue; doubtful ones wait in the
 * photo queue for a moderator. The photo's own status changes only on a final
 * decision, so a `NEEDS_REVIEW` photo stays `PENDING` (or, when re-screened
 * after a report, stays `APPROVED`, MOD-10).
 *
 * Before screening, the job rewrites the stored original without metadata
 * (HEIC as JPEG, MOD-91) and hashes it; a hash close to one of the member's
 * rejected photos is rejected without calling the provider (MOD-9). A main
 * profile photo with no face waits for a moderator (MOD-5). A rejected image
 * is copied aside as evidence and deleted 30 days later (MOD-7).
 *
 * Profile videos (MOD-71) share the rows, queue and decisions with kind
 * `VIDEO`; they skip the rewrite, the hash and the face check, and go to the
 * video provider (MOD-72, MOD-73).
 */
@Injectable()
export class PhotoScreeningService {
  private readonly logger = new Logger(PhotoScreeningService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly events: EventEmitter2,
    private readonly s3: S3Service,
    private readonly audit: AdminAuditService,
    private readonly chats: ChatsService,
    private readonly flags: SafetyFlagsService,
    private readonly photos: PhotosService,
    private readonly videos: ProfileVideosService,
    private readonly claims: QueueClaimsService,
    @Inject(PHOTO_SCREENING_PROVIDER) private readonly provider: PhotoScreeningProvider,
    @Inject(VIDEO_SCREENING_PROVIDER) private readonly videoProvider: VideoScreeningProvider,
    @InjectQueue(MODERATION_QUEUE) private readonly queue: Queue<ModerationJob>,
  ) {}

  // ---- intake ------------------------------------------------------------

  @OnEvent(PHOTO_EVENTS.uploaded)
  async onPhotoUploaded(event: PhotoUploadedEvent): Promise<void> {
    if (event.moderationStatus !== PhotoModerationStatus.PENDING) return;
    await this.safely(() =>
      this.enqueue({
        kind: PhotoReviewKind.PROFILE,
        userId: event.userId,
        photoId: event.photoId,
        storageKey: event.storageKey,
        bucket: event.bucket,
      }),
    );
  }

  @OnEvent(VIDEO_EVENTS.uploaded)
  async onVideoUploaded(event: VideoUploadedEvent): Promise<void> {
    await this.safely(() =>
      this.enqueue({
        kind: PhotoReviewKind.VIDEO,
        userId: event.userId,
        videoId: event.videoId,
        storageKey: event.storageKey,
        bucket: event.bucket,
      }),
    );
  }

  @OnEvent(CHAT_EVENTS.photoPending)
  async onChatPhoto(event: ChatPhotoPendingEvent): Promise<void> {
    await this.safely(() =>
      this.enqueue({
        kind: PhotoReviewKind.CHAT,
        userId: event.senderId,
        messageId: event.messageId,
        storageKey: event.storageKey,
        bucket: event.bucket,
      }),
    );
  }

  /** MOD-10: an `inappropriate_photos` report re-screens the owner's approved photos at `urgent`; they stay visible meanwhile. */
  @OnEvent(SAFETY_EVENTS.reported)
  async onReported(event: ReportedEvent): Promise<void> {
    if (!event.reasons.includes(ReportReason.INAPPROPRIATE_PHOTOS)) return;
    await this.safely(async () => {
      const photos = await this.prisma.photo.findMany({
        where: {
          userId: event.reportedId,
          deletedAt: null,
          moderationStatus: PhotoModerationStatus.APPROVED,
        },
      });
      for (const photo of photos) {
        await this.enqueue(
          {
            kind: PhotoReviewKind.PROFILE,
            userId: photo.userId,
            photoId: photo.id,
            storageKey: photo.storageKey,
            bucket: photo.bucket,
          },
          ModerationPriority.URGENT,
        );
      }
      // MOD-71: the approved profile video is re-screened the same way.
      const video = await this.prisma.profileVideo.findFirst({
        where: {
          userId: event.reportedId,
          deletedAt: null,
          moderationStatus: PhotoModerationStatus.APPROVED,
        },
      });
      if (video) {
        await this.enqueue(
          {
            kind: PhotoReviewKind.VIDEO,
            userId: video.userId,
            videoId: video.id,
            storageKey: video.storageKey,
            bucket: video.bucket,
          },
          ModerationPriority.URGENT,
        );
      }
    });
  }

  private async enqueue(target: ScreeningTarget, priority = ModerationPriority.NORMAL): Promise<void> {
    const review = await this.prisma.photoReview.create({
      data: {
        kind: target.kind,
        userId: target.userId,
        photoId: target.photoId ?? null,
        messageId: target.messageId ?? null,
        videoId: target.videoId ?? null,
        storageKey: target.storageKey,
        bucket: target.bucket,
        priority,
        provider: target.kind === PhotoReviewKind.VIDEO ? this.videoProvider.name : this.provider.name,
      },
    });
    await this.add(review);
  }

  private async add(review: Pick<PhotoReview, 'id' | 'priority'>): Promise<void> {
    await this.queue.add(
      MODERATION_JOBS.photoScreening,
      { reviewId: review.id },
      // MOD-3: 3 attempts from the queue defaults; the job id makes a re-add a no-op.
      {
        jobId: jobId(MODERATION_JOBS.photoScreening, review.id),
        priority: review.priority === ModerationPriority.URGENT ? 1 : 10,
      },
    );
  }

  /**
   * Safety net, every minute: re-adds screenings whose job was lost (Redis
   * down at upload, worker crash) and screens pending photos that never got a
   * review row (the `photo.uploaded` handler failed before it could write one).
   */
  async sweepStuck(): Promise<void> {
    const cutoff = new Date(Date.now() - SWEEP_MIN_AGE_MS);
    await this.safely(async () => {
      const stuck = await this.prisma.photoReview.findMany({
        where: { status: PhotoReviewStatus.SCREENING, createdAt: { lt: cutoff } },
        select: { id: true, priority: true },
        take: 500,
      });
      for (const review of stuck) {
        const job = await this.queue.getJob(jobId(MODERATION_JOBS.photoScreening, review.id));
        if (job && !(await job.isFailed())) continue;
        await job?.remove();
        await this.add(review);
      }
    });
    await this.safely(async () => {
      const pending = await this.prisma.photo.findMany({
        where: {
          moderationStatus: PhotoModerationStatus.PENDING,
          deletedAt: null,
          createdAt: { lt: cutoff },
        },
        select: { id: true, userId: true, storageKey: true, bucket: true },
        take: 200,
      });
      const reviewed = pending.length
        ? await this.prisma.photoReview.findMany({
            where: { kind: PhotoReviewKind.PROFILE, photoId: { in: pending.map((p) => p.id) } },
            select: { photoId: true },
          })
        : [];
      const seen = new Set(reviewed.map((r) => r.photoId));
      for (const photo of pending.filter((p) => !seen.has(p.id))) {
        await this.enqueue({
          kind: PhotoReviewKind.PROFILE,
          userId: photo.userId,
          photoId: photo.id,
          storageKey: photo.storageKey,
          bucket: photo.bucket,
        });
      }
    });
    await this.safely(async () => {
      const pending = await this.prisma.profileVideo.findMany({
        where: {
          moderationStatus: PhotoModerationStatus.PENDING,
          deletedAt: null,
          createdAt: { lt: cutoff },
        },
        select: { id: true, userId: true, storageKey: true, bucket: true },
        take: 200,
      });
      const reviewed = pending.length
        ? await this.prisma.photoReview.findMany({
            where: { kind: PhotoReviewKind.VIDEO, videoId: { in: pending.map((v) => v.id) } },
            select: { videoId: true },
          })
        : [];
      const seen = new Set(reviewed.map((r) => r.videoId));
      for (const video of pending.filter((v) => !seen.has(v.id))) {
        await this.enqueue({
          kind: PhotoReviewKind.VIDEO,
          userId: video.userId,
          videoId: video.id,
          storageKey: video.storageKey,
          bucket: video.bucket,
        });
      }
    });
  }

  // ---- the job -----------------------------------------------------------

  /**
   * MOD-3..6. Throws while retries remain; on the last attempt a provider
   * failure sends the photo to the queue (fail closed, MOD-6).
   */
  async run(reviewId: string, lastAttempt: boolean): Promise<void> {
    const review = await this.prisma.photoReview.findUnique({ where: { id: reviewId } });
    if (!review || review.status !== PhotoReviewStatus.SCREENING) return;
    if (review.kind === PhotoReviewKind.VIDEO) return this.runVideo(review, lastAttempt);

    const prepared = await this.prepare(review, lastAttempt);

    // MOD-9: the same image as one of the member's rejected photos never reaches the provider.
    if (prepared.phash && (await this.matchesRejected(review.userId, prepared.phash, review.id))) {
      await this.decide(
        review,
        { status: PhotoReviewStatus.REJECTED, reason: SCREENING_REASONS.reupload },
        { labels: [], topConfidence: null, phash: prepared.phash },
      );
      return;
    }

    const detectFaces = await this.isMainPhoto(review);
    let labels: ScreeningLabel[] = [];
    let faces: number | null = null;
    let outcome: Outcome;
    try {
      const result = await this.provider.screen({
        storageKey: review.storageKey,
        bucket: review.bucket,
        bytes: prepared.bytes,
        detectFaces,
      });
      labels = result.labels;
      faces = result.faces;
      outcome = this.classify(labels);
      // MOD-5: no face is never a rejection, only a second look at the main photo.
      if (outcome.status === PhotoReviewStatus.APPROVED && detectFaces && faces === 0) {
        outcome = { status: PhotoReviewStatus.NEEDS_REVIEW, reason: SCREENING_REASONS.noFace };
      }
    } catch (error) {
      if (!lastAttempt) throw error;
      this.logger.warn(`Screening ${reviewId} failed after retries: ${(error as Error).message}`);
      outcome = { status: PhotoReviewStatus.NEEDS_REVIEW, reason: SCREENING_REASONS.failed };
    }

    const top = labels.reduce((max, l) => Math.max(max, l.confidence), 0);
    await this.decide(review, outcome, {
      labels: labels as unknown as Prisma.InputJsonValue,
      topConfidence: labels.length ? top : null,
      phash: prepared.phash,
      faceCount: faces,
    });
  }

  /** MOD-71..73: labels for the whole clip from the video provider, classified like a photo's. */
  private async runVideo(review: PhotoReview, lastAttempt: boolean): Promise<void> {
    let labels: ScreeningLabel[] = [];
    let outcome: Outcome;
    try {
      labels = (await this.videoProvider.screen({ storageKey: review.storageKey, bucket: review.bucket }))
        .labels;
      outcome = this.classify(labels);
    } catch (error) {
      if (!lastAttempt) throw error;
      this.logger.warn(`Video screening ${review.id} failed after retries: ${(error as Error).message}`);
      outcome = { status: PhotoReviewStatus.NEEDS_REVIEW, reason: SCREENING_REASONS.failed };
    }
    const top = labels.reduce((max, l) => Math.max(max, l.confidence), 0);
    await this.decide(review, outcome, {
      labels: labels as unknown as Prisma.InputJsonValue,
      topConfidence: labels.length ? top : null,
    });
  }

  /**
   * Reads the original once: rewrites it without metadata when needed (HEIC
   * becomes JPEG, EXIF and GPS go, MOD-91), hashes it (MOD-9) and makes the
   * screening JPEG. A storage error retries the job; an undecodable image
   * goes on without bytes and lets the provider decide (MOD-6).
   */
  private async prepare(review: PhotoReview, lastAttempt: boolean): Promise<Prepared> {
    let raw: Buffer;
    try {
      raw = await this.s3.getObjectBytes(review.storageKey, review.bucket);
    } catch (error) {
      if (!lastAttempt) throw error;
      this.logger.warn(`Reading ${review.storageKey} failed: ${(error as Error).message}`);
      return { phash: null };
    }
    try {
      const clean = await normalizeOriginal(raw);
      if (clean.changed)
        await this.rewriteOriginal(review, clean.bytes, clean.contentType, clean.width, clean.height);
      const [bytes, phash] = await Promise.all([
        screeningJpeg(clean.bytes, SCREENING_DEFAULTS.maxSidePx),
        dHash(clean.bytes),
      ]);
      return { bytes, phash };
    } catch (error) {
      this.logger.warn(`Preparing ${review.storageKey} failed: ${(error as Error).message}`);
      return { phash: null };
    }
  }

  /** Same key, so the photo row, the chat message and the file row keep pointing at it. */
  private async rewriteOriginal(
    review: PhotoReview,
    bytes: Buffer,
    contentType: string,
    width: number,
    height: number,
  ) {
    await this.s3.putObject(review.storageKey, bytes, contentType, review.bucket);
    if (review.photoId) {
      await this.prisma.photo.updateMany({
        where: { id: review.photoId, storageKey: review.storageKey },
        data: { contentType, sizeBytes: bytes.length, width, height },
      });
    }
  }

  /** MOD-9: a dHash within a few bits of any of the member's rejected photos. */
  private async matchesRejected(userId: string, phash: string, reviewId: string): Promise<boolean> {
    const rejected = await this.prisma.photoReview.findMany({
      where: { userId, status: PhotoReviewStatus.REJECTED, phash: { not: null }, id: { not: reviewId } },
      select: { phash: true },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    return rejected.some((r) => hammingDistance(r.phash!, phash) <= MODERATION_RULES.reuploadMaxDistance);
  }

  /** MOD-5: faces are checked on the main (first) profile photo only. */
  private async isMainPhoto(review: PhotoReview): Promise<boolean> {
    if (review.kind !== PhotoReviewKind.PROFILE || !review.photoId) return false;
    const photo = await this.prisma.photo.findUnique({
      where: { id: review.photoId },
      select: { position: true, deletedAt: true },
    });
    return !!photo && !photo.deletedAt && photo.position === 0;
  }

  /** MOD-4 on top-level labels; thresholds from env (MOD-29). */
  classify(labels: ScreeningLabel[]): Outcome {
    const { rejectAt, reviewAt, rejectLabels } = this.thresholds();
    const topLevel = labels.filter((l) => !l.parent);
    const considered = topLevel.length ? topLevel : labels;
    const rejecting = considered
      .filter((l) => rejectLabels.includes(l.name) && l.confidence >= rejectAt)
      .sort((a, b) => b.confidence - a.confidence)[0];
    if (rejecting) return { status: PhotoReviewStatus.REJECTED, reason: rejecting.name };
    const doubtful = considered
      .filter((l) => l.confidence >= reviewAt)
      .sort((a, b) => b.confidence - a.confidence)[0];
    if (doubtful) return { status: PhotoReviewStatus.NEEDS_REVIEW, reason: doubtful.name };
    return { status: PhotoReviewStatus.APPROVED, reason: null };
  }

  // ---- moderator queue ---------------------------------------------------

  /** Photo queue (moderation.md Queues): `urgent` first, then oldest first (MOD-13). */
  async photoQueue(first = 20, after?: string | null): Promise<AdminPhotoQueueOutput> {
    const take = Math.min(Math.max(first, 1), MODERATION_RULES.pageSizeMax);
    const skip = decodeOffset(after);
    const rows = await this.prisma.photoReview.findMany({
      where: { status: PhotoReviewStatus.NEEDS_REVIEW },
      // 'URGENT' sorts after 'NORMAL', so descending puts urgent first.
      orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
      skip,
      take: take + 1,
    });
    const page = rows.slice(0, take);
    const owners = [...new Set(page.map((r) => r.userId))];
    const rejected = owners.length
      ? await this.prisma.photoReview.groupBy({
          by: ['userId'],
          where: { userId: { in: owners }, status: PhotoReviewStatus.REJECTED },
          _count: { _all: true },
        })
      : [];
    const rejectedBy = new Map(rejected.map((r) => [r.userId, r._count._all]));
    const claims = await this.claims.claimsFor(
      QueueItemType.PHOTO,
      page.map((r) => r.id),
    );
    const data = await Promise.all(
      page.map((row) => this.toQueueItem(row, rejectedBy.get(row.userId) ?? 0, claims.get(row.id) ?? null)),
    );
    const hasNextPage = rows.length > take;
    return {
      data,
      pageInfo: {
        hasNextPage,
        hasPreviousPage: skip > 0,
        startCursor: page.length ? encodeOffset(skip) : null,
        endCursor: hasNextPage ? encodeOffset(skip + take) : null,
      },
    };
  }

  /**
   * `approve_photo` / `reject_photo` (moderation.md Actions); reject needs a
   * reason key. Audited in the same transaction (MOD-17). Refused while another
   * moderator holds the item (MOD-12); the decision ends any claim.
   */
  async reviewPhoto(
    actorId: string,
    reviewId: string,
    decision: ModerationDecision,
    reason: string | null | undefined,
    meta: ClientMeta,
  ): Promise<PhotoQueueItem> {
    const review = await this.prisma.photoReview.findUnique({ where: { id: reviewId } });
    if (!review) throw new ModerationError(ModerationErrorCode.NOT_FOUND);
    if (review.status !== PhotoReviewStatus.NEEDS_REVIEW && review.status !== PhotoReviewStatus.SCREENING) {
      throw new ModerationError(ModerationErrorCode.ALREADY_RESOLVED);
    }
    const key = reason?.trim() || null;
    if (decision === ModerationDecision.REJECT && !key)
      throw new ModerationError(ModerationErrorCode.REASON_REQUIRED);
    await this.claims.assertFree(actorId, QueueItemType.PHOTO, [review.id]);
    const outcome: Outcome =
      decision === ModerationDecision.APPROVE
        ? { status: PhotoReviewStatus.APPROVED, reason: null }
        : { status: PhotoReviewStatus.REJECTED, reason: key };

    const updated = await this.decide(review, outcome, {}, { actorId, meta });
    return this.toQueueItem(updated, 0, null);
  }

  // ---- decision ----------------------------------------------------------

  private async decide(
    review: PhotoReview,
    outcome: Outcome,
    screening: {
      labels?: Prisma.InputJsonValue;
      topConfidence?: number | null;
      phash?: string | null;
      faceCount?: number | null;
    },
    moderator?: { actorId: string; meta: ClientMeta },
  ): Promise<PhotoReview> {
    const now = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.photoReview.update({
        where: { id: review.id },
        data: {
          ...screening,
          status: outcome.status,
          reason: outcome.reason ?? (outcome.status === PhotoReviewStatus.APPROVED ? null : review.reason),
          ...(moderator ? { reviewedById: moderator.actorId, reviewedAt: now } : {}),
        },
      });
      let before: string | null = null;
      if (review.photoId && outcome.status !== PhotoReviewStatus.NEEDS_REVIEW) {
        const photo = await tx.photo.findUnique({
          where: { id: review.photoId },
          select: { moderationStatus: true },
        });
        before = photo?.moderationStatus ?? null;
        await tx.photo.updateMany({
          where: { id: review.photoId, deletedAt: null },
          data:
            outcome.status === PhotoReviewStatus.APPROVED
              ? { moderationStatus: PhotoModerationStatus.APPROVED, rejectionReason: null, moderatedAt: now }
              : {
                  moderationStatus: PhotoModerationStatus.REJECTED,
                  rejectionReason: outcome.reason,
                  moderatedAt: now,
                },
        });
      }
      if (review.videoId && outcome.status !== PhotoReviewStatus.NEEDS_REVIEW) {
        const video = await tx.profileVideo.findUnique({
          where: { id: review.videoId },
          select: { moderationStatus: true },
        });
        before = video?.moderationStatus ?? null;
        await tx.profileVideo.updateMany({
          where: { id: review.videoId, deletedAt: null },
          data:
            outcome.status === PhotoReviewStatus.APPROVED
              ? { moderationStatus: PhotoModerationStatus.APPROVED, rejectionReason: null, moderatedAt: now }
              : {
                  moderationStatus: PhotoModerationStatus.REJECTED,
                  rejectionReason: outcome.reason,
                  moderatedAt: now,
                },
        });
      }
      if (outcome.status !== PhotoReviewStatus.NEEDS_REVIEW)
        await this.claims.drop(QueueItemType.PHOTO, [review.id], tx);
      if (moderator) {
        await this.audit.record(
          {
            actorId: moderator.actorId,
            action:
              outcome.status === PhotoReviewStatus.APPROVED
                ? AdminAuditAction.PHOTO_APPROVE
                : AdminAuditAction.PHOTO_REJECT,
            entityType: AdminAuditEntity.PHOTO,
            entityId: review.photoId ?? review.videoId ?? review.messageId,
            before: { reviewStatus: review.status, photoStatus: before },
            after: {
              reviewStatus: outcome.status,
              reason: outcome.reason,
              reviewId: review.id,
              kind: review.kind,
              userId: review.userId,
            },
            actorIp: moderator.meta.ip,
            userAgent: moderator.meta.userAgent,
          },
          tx,
        );
      }
      return row;
    });

    // Before chats releases a rejected chat photo's file, so the evidence copy exists (MOD-7).
    if (outcome.status === PhotoReviewStatus.REJECTED) await this.safely(() => this.hold(updated));
    if (review.messageId && outcome.status !== PhotoReviewStatus.NEEDS_REVIEW) {
      await this.safely(() =>
        this.chats.resolvePhoto(review.messageId!, outcome.status === PhotoReviewStatus.APPROVED),
      );
    }
    if (!moderator && outcome.status === PhotoReviewStatus.REJECTED)
      await this.safely(() => this.checkRejections(review.userId));

    const event: PhotoDecidedEvent = {
      reviewId: review.id,
      kind: review.kind as PhotoReviewKind,
      userId: review.userId,
      photoId: review.photoId,
      messageId: review.messageId,
      videoId: review.videoId,
      status: outcome.status,
      automatic: !moderator,
    };
    this.events.emit(MODERATION_EVENTS.photoDecided, event);
    return updated;
  }

  /** MOD-9: three automatic rejections in 24 h flag the member. */
  private async checkRejections(userId: string): Promise<void> {
    const count = await this.prisma.photoReview.count({
      where: {
        userId,
        status: PhotoReviewStatus.REJECTED,
        reviewedById: null,
        updatedAt: { gte: new Date(Date.now() - MODERATION_RULES.autoRejectionsWindowH * HOUR_MS) },
      },
    });
    if (count >= MODERATION_RULES.autoRejectionsToFlag) {
      await this.flags.raise(userId, UserFlagType.PHOTO_REJECTIONS, ModerationPriority.NORMAL, {
        rejections: count,
      });
    }
  }

  // ---- rejected images (MOD-7) -------------------------------------------

  /** Copies a rejected image under `moderation/rejected/`, where neither the owner nor the file cleanup removes it. */
  private async hold(review: PhotoReview): Promise<void> {
    if (review.heldKey) return;
    const heldKey = storageKeys.heldRejection(review.id);
    await this.s3.copyObject(review.storageKey, review.bucket, heldKey, review.bucket);
    await this.prisma.photoReview.update({
      where: { id: review.id },
      data: { heldKey, heldBucket: review.bucket },
    });
  }

  /**
   * 30 days after a rejection: delete the held copy, and take a profile photo
   * that is still rejected off the profile (its original goes with the file
   * cleanup). The review row and its hash stay for MOD-9. Report evidence
   * under `evidence/` is a separate copy and is not touched.
   */
  async purgeRejected(): Promise<void> {
    await this.safely(async () => {
      const cutoff = new Date(Date.now() - MODERATION_RULES.rejectedRetentionDays * DAY_MS);
      const rows = await this.prisma.photoReview.findMany({
        where: { status: PhotoReviewStatus.REJECTED, purgedAt: null, updatedAt: { lt: cutoff } },
        orderBy: { updatedAt: 'asc' },
        take: 500,
      });
      let purged = 0;
      for (const row of rows) {
        try {
          if (row.heldKey) await this.s3.deleteObject(row.heldKey, row.heldBucket ?? row.bucket);
          if (row.kind === PhotoReviewKind.PROFILE && row.photoId)
            await this.photos.removeRejected(row.photoId);
          if (row.kind === PhotoReviewKind.VIDEO && row.videoId)
            await this.videos.removeRejected(row.videoId);
          await this.prisma.photoReview.update({ where: { id: row.id }, data: { purgedAt: new Date() } });
          purged++;
        } catch (error) {
          this.logger.warn(`Purging rejected photo ${row.id} failed: ${(error as Error).message}`);
        }
      }
      if (purged) this.logger.log(`Purged ${purged} rejected photo(s)`);
    });
  }

  // ---- helpers -----------------------------------------------------------

  private thresholds() {
    const configured =
      this.config.getOrThrow<IAppConfig['moderation']['photoScreening']>('moderation.photoScreening');
    return {
      rejectAt: configured.rejectAt ?? SCREENING_DEFAULTS.rejectAt,
      reviewAt: configured.reviewAt ?? SCREENING_DEFAULTS.reviewAt,
      rejectLabels: configured.rejectLabels.length
        ? configured.rejectLabels
        : ([...SCREENING_DEFAULTS.rejectLabels] as string[]),
    };
  }

  private async toQueueItem(
    row: PhotoReview,
    ownerRejections: number,
    claim: PhotoQueueItem['claim'],
  ): Promise<PhotoQueueItem> {
    const { url } = await this.s3.createPresignedDownloadUrl({
      key: row.heldKey ?? row.storageKey,
      bucket: row.heldKey ? (row.heldBucket ?? row.bucket) : row.bucket,
      expiresIn: MODERATION_RULES.imageUrlTtlS,
    });
    return {
      id: row.id,
      kind: row.kind as PhotoReviewKind,
      status: row.status as PhotoReviewStatus,
      priority: row.priority as ModerationPriority,
      photoId: row.photoId,
      messageId: row.messageId,
      videoId: row.videoId,
      userId: row.userId,
      provider: row.provider,
      labels: (row.labels as unknown as ScreeningLabel[] | null) ?? [],
      topConfidence: row.topConfidence,
      reason: row.reason,
      faceCount: row.faceCount,
      imageUrl: url,
      ownerRejections,
      reviewedBy: row.reviewedById,
      reviewedAt: row.reviewedAt,
      createdAt: row.createdAt,
      claim,
    };
  }

  private async safely(run: () => Promise<unknown>): Promise<void> {
    try {
      await run();
    } catch (error) {
      this.logger.error(`Photo screening step failed: ${(error as Error).message}`);
    }
  }
}
