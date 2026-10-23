import { Injectable } from '@nestjs/common';
import {
  ModerationDecision,
  ModerationErrorCode,
  ModerationPriority,
  PhotoReviewKind,
  PhotoReviewStatus,
  QueueItemType,
} from '@repo/core';
import type { PhotoReview } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import type { ClientMeta } from '@core/auth/session.service';
import { AdminPhotoQueueOutput } from '../dtos/admin-photo-queue.output';
import { PhotoQueueItem } from '../dtos/moderation.dto';
import { ModerationError } from '../moderation.errors';
import { MODERATION_RULES } from '../moderation.constants';
import { decodeOffset, encodeOffset } from '../moderation.cursor';
import type { ScreeningLabel } from '../providers/photo-screening.provider';
import { PhotoDecisionService } from './photo-decision.service';
import type { Outcome } from '../utils/photo-screening.util';
import { QueueClaimsService } from './queue-claims.service';

/**
 * The moderator photo queue (moderation.md Queues, MOD-12, MOD-13, MOD-17):
 * doubtful screenings wait here; `approve_photo` / `reject_photo` decide them.
 */
@Injectable()
export class PhotoReviewQueueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
    private readonly claims: QueueClaimsService,
    private readonly decisions: PhotoDecisionService,
  ) {}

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

    const updated = await this.decisions.decide(review, outcome, {}, { actorId, meta });
    return this.toQueueItem(updated, 0, null);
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
}
