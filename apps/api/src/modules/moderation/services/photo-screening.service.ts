import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PhotoReviewKind, PhotoReviewStatus } from '@repo/core';
import type { IAppConfig } from '@core/config/configuration';
import type { PhotoReview, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import { dHash, hammingDistance, normalizeOriginal, screeningJpeg } from '@modules/photos';
import { MODERATION_RULES, SCREENING_DEFAULTS, SCREENING_REASONS } from '../moderation.constants';
import {
  PHOTO_SCREENING_PROVIDER,
  type PhotoScreeningProvider,
  type ScreeningLabel,
} from '../providers/photo-screening.provider';
import { VIDEO_SCREENING_PROVIDER, type VideoScreeningProvider } from '../providers/video-screening.provider';
import { PhotoDecisionService } from './photo-decision.service';
import type { Outcome } from '../utils/photo-screening.util';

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
 *
 * This class is the screening job; intake is `PhotoScreeningIntakeService`,
 * the decision `PhotoDecisionService`, the moderator queue
 * `PhotoReviewQueueService` and MOD-7 `RejectedPhotosService`.
 */
@Injectable()
export class PhotoScreeningService {
  private readonly logger = new Logger(PhotoScreeningService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly s3: S3Service,
    private readonly decisions: PhotoDecisionService,
    @Inject(PHOTO_SCREENING_PROVIDER) private readonly provider: PhotoScreeningProvider,
    @Inject(VIDEO_SCREENING_PROVIDER) private readonly videoProvider: VideoScreeningProvider,
  ) {}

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
      await this.decisions.decide(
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
    await this.decisions.decide(review, outcome, {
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
    await this.decisions.decide(review, outcome, {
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
}
