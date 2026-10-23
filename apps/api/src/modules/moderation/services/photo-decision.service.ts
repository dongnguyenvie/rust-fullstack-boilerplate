import { Injectable, Logger } from '@nestjs/common';
import {
  HOUR_MS,
  ModerationPriority,
  PhotoModerationStatus,
  PhotoReviewKind,
  PhotoReviewStatus,
  QueueItemType,
  UserFlagType,
} from '@repo/core';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { PhotoReview, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import type { ClientMeta } from '@core/auth/session.service';
import { AdminAuditService } from '@core/audit/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
import { ChatsService } from '@modules/chats';
import { SafetyFlagsService } from '@modules/safety';
import { MODERATION_RULES } from '../moderation.constants';
import { MODERATION_EVENTS, type PhotoDecidedEvent } from '../moderation.events';
import { type Outcome, safely } from '../utils/photo-screening.util';
import { QueueClaimsService } from './queue-claims.service';
import { RejectedPhotosService } from './rejected-photos.service';

/**
 * The decision on a photo review, automatic or by a moderator (MOD-3..11,
 * MOD-17). The photo's own status changes only on a final decision, so a
 * `NEEDS_REVIEW` photo stays `PENDING` (or, when re-screened after a report,
 * stays `APPROVED`, MOD-10). A rejected image is held as evidence (MOD-7);
 * three automatic rejections in 24 h flag the member (MOD-9). Profile videos
 * (MOD-71) share the rows and decisions with kind `VIDEO`.
 */
@Injectable()
export class PhotoDecisionService {
  // Logs keep the context of the service this was split from.
  private readonly logger = new Logger('PhotoScreeningService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
    private readonly audit: AdminAuditService,
    private readonly chats: ChatsService,
    private readonly flags: SafetyFlagsService,
    private readonly claims: QueueClaimsService,
    private readonly rejected: RejectedPhotosService,
  ) {}

  async decide(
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
    if (outcome.status === PhotoReviewStatus.REJECTED)
      await safely(this.logger, () => this.rejected.hold(updated));
    if (review.messageId && outcome.status !== PhotoReviewStatus.NEEDS_REVIEW) {
      await safely(this.logger, () =>
        this.chats.resolvePhoto(review.messageId!, outcome.status === PhotoReviewStatus.APPROVED),
      );
    }
    if (!moderator && outcome.status === PhotoReviewStatus.REJECTED)
      await safely(this.logger, () => this.checkRejections(review.userId));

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
}
