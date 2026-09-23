import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { Queue } from 'bullmq';
import type { PhotoReview, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import { JOB_NAMES, QUEUE_NAMES } from '@modules/@queue/core';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { CHAT_EVENTS, type ChatPhotoPendingEvent } from '@modules/chats/chats.constants';
import { ChatsService } from '@modules/chats/chats.service';
import { PHOTO_EVENTS, PhotoModerationStatus, type PhotoUploadedEvent } from '@modules/photos/photos.constants';
import { SafetyFlagsService } from '@modules/safety/services/safety-flags.service';
import { ReportReason, SAFETY_EVENTS, SafetyPriority, UserFlagType, type ReportedEvent } from '@modules/safety/safety.constants';
import { AdminAuditService } from '../../admin/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '../../admin/admin-audit-vocabulary';
import { PhotoQueueItem, PhotoQueuePage } from '../dtos/moderation.dto';
import { ModerationError } from '../errors/moderation-error';
import {
  MODERATION_ERRORS,
  MODERATION_EVENTS,
  MODERATION_RULES,
  PhotoDecision,
  PhotoReviewKind,
  PhotoReviewStatus,
  SCREENING_DEFAULTS,
  type PhotoDecidedEvent,
  type ScreenPhotoJob,
} from '../moderation.constants';
import { decodeOffset, encodeOffset } from '../moderation.cursor';
import { PHOTO_SCREENING_PROVIDER, type PhotoScreeningProvider, type ScreeningLabel } from '../providers/photo-screening.provider';

const HOUR_MS = 60 * 60 * 1000;

interface ScreeningTarget {
  kind: PhotoReviewKind;
  userId: string;
  photoId?: string | null;
  messageId?: string | null;
  storageKey: string;
  bucket: string;
}

interface Outcome {
  status: PhotoReviewStatus.APPROVED | PhotoReviewStatus.NEEDS_REVIEW | PhotoReviewStatus.REJECTED;
  reason: string | null;
}

/**
 * The photo pipeline (MOD-1..11): every profile and chat photo is screened by
 * the configured provider in the `moderation` queue; doubtful ones wait in the
 * photo queue for a moderator. The photo's own status changes only on a final
 * decision, so a `NEEDS_REVIEW` photo stays `PENDING` (or, when re-screened
 * after a report, stays `APPROVED`, MOD-10).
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
    @Inject(PHOTO_SCREENING_PROVIDER) private readonly provider: PhotoScreeningProvider,
    @InjectQueue(QUEUE_NAMES.moderation) private readonly queue: Queue<ScreenPhotoJob>,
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
        where: { userId: event.reportedId, deletedAt: null, moderationStatus: PhotoModerationStatus.APPROVED },
      });
      for (const photo of photos) {
        await this.enqueue(
          { kind: PhotoReviewKind.PROFILE, userId: photo.userId, photoId: photo.id, storageKey: photo.storageKey, bucket: photo.bucket },
          SafetyPriority.URGENT,
        );
      }
    });
  }

  private async enqueue(target: ScreeningTarget, priority = SafetyPriority.NORMAL): Promise<void> {
    const review = await this.prisma.photoReview.create({
      data: {
        kind: target.kind,
        userId: target.userId,
        photoId: target.photoId ?? null,
        messageId: target.messageId ?? null,
        storageKey: target.storageKey,
        bucket: target.bucket,
        priority,
        provider: this.provider.name,
      },
    });
    await this.add(review);
  }

  private async add(review: Pick<PhotoReview, 'id' | 'priority'>): Promise<void> {
    await this.queue.add(
      JOB_NAMES.moderation.screenPhoto,
      { reviewId: review.id },
      // MOD-3: 3 attempts from the queue defaults; the job id makes a re-add a no-op.
      { jobId: review.id, priority: review.priority === SafetyPriority.URGENT ? 1 : 10 },
    );
  }

  /** Re-adds screenings whose job was lost (Redis down at upload, worker crash). */
  @Cron(CronExpression.EVERY_10_MINUTES, { waitForCompletion: true })
  async sweepStuck(): Promise<void> {
    await this.safely(async () => {
      const stuck = await this.prisma.photoReview.findMany({
        where: { status: PhotoReviewStatus.SCREENING, createdAt: { lt: new Date(Date.now() - 5 * 60 * 1000) } },
        select: { id: true, priority: true },
        take: 500,
      });
      for (const review of stuck) {
        const job = await this.queue.getJob(review.id);
        if (job && !(await job.isFailed())) continue;
        await job?.remove();
        await this.add(review);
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

    let labels: ScreeningLabel[] = [];
    let outcome: Outcome;
    try {
      const result = await this.provider.screen({ storageKey: review.storageKey, bucket: review.bucket });
      labels = result.labels;
      outcome = this.classify(labels);
    } catch (error) {
      if (!lastAttempt) throw error;
      this.logger.warn(`Screening ${reviewId} failed after retries: ${(error as Error).message}`);
      outcome = { status: PhotoReviewStatus.NEEDS_REVIEW, reason: 'screening_failed' };
    }

    const top = labels.reduce((max, l) => Math.max(max, l.confidence), 0);
    await this.decide(review, outcome, {
      labels: labels as unknown as Prisma.InputJsonValue,
      topConfidence: labels.length ? top : null,
    });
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
    const doubtful = considered.filter((l) => l.confidence >= reviewAt).sort((a, b) => b.confidence - a.confidence)[0];
    if (doubtful) return { status: PhotoReviewStatus.NEEDS_REVIEW, reason: doubtful.name };
    return { status: PhotoReviewStatus.APPROVED, reason: null };
  }

  // ---- moderator queue ---------------------------------------------------

  /** Photo queue (moderation.md Queues): `urgent` first, then oldest first (MOD-13). */
  async photoQueue(first = 20, after?: string | null): Promise<PhotoQueuePage> {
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
    const data = await Promise.all(page.map((row) => this.toQueueItem(row, rejectedBy.get(row.userId) ?? 0)));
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

  /** `approve_photo` / `reject_photo` (moderation.md Actions); reject needs a reason key. Audited in the same transaction (MOD-17). */
  async reviewPhoto(
    actorId: string,
    reviewId: string,
    decision: PhotoDecision,
    reason: string | null | undefined,
    meta: ClientMeta,
  ): Promise<PhotoQueueItem> {
    const review = await this.prisma.photoReview.findUnique({ where: { id: reviewId } });
    if (!review) throw new ModerationError(MODERATION_ERRORS.notFound);
    if (review.status !== PhotoReviewStatus.NEEDS_REVIEW && review.status !== PhotoReviewStatus.SCREENING) {
      throw new ModerationError(MODERATION_ERRORS.alreadyResolved);
    }
    const key = reason?.trim() || null;
    if (decision === PhotoDecision.REJECT && !key) throw new ModerationError(MODERATION_ERRORS.reasonRequired);
    const outcome: Outcome =
      decision === PhotoDecision.APPROVE
        ? { status: PhotoReviewStatus.APPROVED, reason: null }
        : { status: PhotoReviewStatus.REJECTED, reason: key };

    const updated = await this.decide(review, outcome, {}, { actorId, meta });
    return this.toQueueItem(updated, 0);
  }

  // ---- decision ----------------------------------------------------------

  private async decide(
    review: PhotoReview,
    outcome: Outcome,
    screening: { labels?: Prisma.InputJsonValue; topConfidence?: number | null },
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
          ...(moderator ? { reviewedBy: moderator.actorId, reviewedAt: now } : {}),
        },
      });
      let before: string | null = null;
      if (review.photoId && outcome.status !== PhotoReviewStatus.NEEDS_REVIEW) {
        const photo = await tx.photo.findUnique({ where: { id: review.photoId }, select: { moderationStatus: true } });
        before = photo?.moderationStatus ?? null;
        await tx.photo.updateMany({
          where: { id: review.photoId, deletedAt: null },
          data:
            outcome.status === PhotoReviewStatus.APPROVED
              ? { moderationStatus: PhotoModerationStatus.APPROVED, rejectionReason: null, moderatedAt: now }
              : { moderationStatus: PhotoModerationStatus.REJECTED, rejectionReason: outcome.reason, moderatedAt: now },
        });
      }
      if (moderator) {
        await this.audit.record(
          {
            actorId: moderator.actorId,
            action: outcome.status === PhotoReviewStatus.APPROVED ? AdminAuditAction.PHOTO_APPROVE : AdminAuditAction.PHOTO_REJECT,
            entityType: AdminAuditEntity.PHOTO,
            entityId: review.photoId ?? review.messageId,
            before: { reviewStatus: review.status, photoStatus: before },
            after: { reviewStatus: outcome.status, reason: outcome.reason, reviewId: review.id, kind: review.kind, userId: review.userId },
            actorIp: moderator.meta.ip,
            userAgent: moderator.meta.userAgent,
          },
          tx,
        );
      }
      return row;
    });

    if (review.messageId && outcome.status !== PhotoReviewStatus.NEEDS_REVIEW) {
      await this.safely(() => this.chats.resolvePhoto(review.messageId!, outcome.status === PhotoReviewStatus.APPROVED));
    }
    if (!moderator && outcome.status === PhotoReviewStatus.REJECTED) await this.safely(() => this.checkRejections(review.userId));

    const event: PhotoDecidedEvent = {
      reviewId: review.id,
      kind: review.kind as PhotoReviewKind,
      userId: review.userId,
      photoId: review.photoId,
      messageId: review.messageId,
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
        reviewedBy: null,
        updatedAt: { gte: new Date(Date.now() - MODERATION_RULES.autoRejectionsWindowH * HOUR_MS) },
      },
    });
    if (count >= MODERATION_RULES.autoRejectionsToFlag) {
      await this.flags.raise(userId, UserFlagType.PHOTO_REJECTIONS, SafetyPriority.NORMAL, { rejections: count });
    }
  }

  // ---- helpers -----------------------------------------------------------

  private thresholds() {
    const num = (key: string, fallback: number) => {
      const value = Number(this.config.get<string>(key));
      return Number.isFinite(value) && value > 0 ? value : fallback;
    };
    const labels = this.config.get<string>('PHOTO_SCREENING_REJECT_LABELS');
    return {
      rejectAt: num('PHOTO_SCREENING_REJECT_AT', SCREENING_DEFAULTS.rejectAt),
      reviewAt: num('PHOTO_SCREENING_REVIEW_AT', SCREENING_DEFAULTS.reviewAt),
      rejectLabels: labels
        ? labels.split(',').map((l) => l.trim()).filter(Boolean)
        : ([...SCREENING_DEFAULTS.rejectLabels] as string[]),
    };
  }

  private async toQueueItem(row: PhotoReview, ownerRejections: number): Promise<PhotoQueueItem> {
    const { url } = await this.s3.createPresignedDownloadUrl({
      key: row.storageKey,
      bucket: row.bucket,
      expiresIn: MODERATION_RULES.imageUrlTtlS,
    });
    return {
      id: row.id,
      kind: row.kind as PhotoReviewKind,
      status: row.status as PhotoReviewStatus,
      priority: row.priority as SafetyPriority,
      photoId: row.photoId,
      messageId: row.messageId,
      userId: row.userId,
      provider: row.provider,
      labels: (row.labels as unknown as ScreeningLabel[] | null) ?? [],
      topConfidence: row.topConfidence,
      reason: row.reason,
      imageUrl: url,
      ownerRejections,
      reviewedBy: row.reviewedBy,
      reviewedAt: row.reviewedAt,
      createdAt: row.createdAt,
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
