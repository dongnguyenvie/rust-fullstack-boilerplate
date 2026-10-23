import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  ModerationPriority,
  PhotoModerationStatus,
  PhotoReviewKind,
  PhotoReviewStatus,
  ReportReason,
} from '@repo/core';
import { OnEvent } from '@nestjs/event-emitter';
import type { Queue } from 'bullmq';
import type { PhotoReview } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { jobId } from '@queue/core';
import { MODERATION_JOBS, MODERATION_QUEUE, type ModerationJob } from '../jobs/moderation.jobs';
import { CHAT_EVENTS, type ChatPhotoPendingEvent } from '@modules/chats';
import {
  PHOTO_EVENTS,
  type PhotoUploadedEvent,
  VIDEO_EVENTS,
  type VideoUploadedEvent,
} from '@modules/photos';
import { type ReportedEvent, SAFETY_EVENTS } from '@modules/safety';
import { PHOTO_SCREENING_PROVIDER, type PhotoScreeningProvider } from '../providers/photo-screening.provider';
import { VIDEO_SCREENING_PROVIDER, type VideoScreeningProvider } from '../providers/video-screening.provider';
import { safely } from '../utils/photo-screening.util';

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

/**
 * Intake of the photo pipeline (MOD-1..3, MOD-10, MOD-71): every profile
 * photo, profile video and chat photo gets a screening row and a job in the
 * `moderation` queue; an `inappropriate_photos` report re-screens the owner's
 * approved photos and video at `urgent`. The sweep re-adds lost jobs.
 */
@Injectable()
export class PhotoScreeningIntakeService {
  // Logs keep the context of the service this was split from.
  private readonly logger = new Logger('PhotoScreeningService');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PHOTO_SCREENING_PROVIDER) private readonly provider: PhotoScreeningProvider,
    @Inject(VIDEO_SCREENING_PROVIDER) private readonly videoProvider: VideoScreeningProvider,
    @InjectQueue(MODERATION_QUEUE) private readonly queue: Queue<ModerationJob>,
  ) {}

  @OnEvent(PHOTO_EVENTS.uploaded)
  async onPhotoUploaded(event: PhotoUploadedEvent): Promise<void> {
    if (event.moderationStatus !== PhotoModerationStatus.PENDING) return;
    await safely(this.logger, () =>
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
    await safely(this.logger, () =>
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
    await safely(this.logger, () =>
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
    await safely(this.logger, async () => {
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
    await safely(this.logger, async () => {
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
    await safely(this.logger, async () => {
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
    await safely(this.logger, async () => {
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
}
