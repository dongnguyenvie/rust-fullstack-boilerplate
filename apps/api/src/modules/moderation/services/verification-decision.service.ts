import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { ModerationErrorCode, PhotoModerationStatus, QueueItemType, VerificationMethod } from '@repo/core';
import type { VerificationRequest } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import type { ClientMeta } from '@core/auth/session.service';
import { AdminAuditService } from '@core/audit/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
import { ModerationError } from '../moderation.errors';
import {
  FACE_VERIFICATION_PROVIDER,
  type FaceVerificationProvider,
} from '../providers/face-verification.provider';
import { VERIFICATION_RULES, VerificationStatus } from '../verification.constants';
import {
  VERIFICATION_EVENTS,
  type VerificationDecidedEvent,
  type VerificationSubmittedEvent,
} from '../moderation.events';
import { QueueClaimsService } from './queue-claims.service';

/**
 * The decision on a pending selfie verification: the moderator's
 * (`VerificationReviewService`, MOD-65) and the optional automatic check
 * (MOD-68). Approval sets the badge; the decision ends the claim, is audited and
 * emits `verification.decided`.
 */
@Injectable()
export class VerificationDecisionService {
  // Logs keep the context of the service this was split from.
  private readonly logger = new Logger('VerificationService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly events: EventEmitter2,
    private readonly audit: AdminAuditService,
    private readonly claims: QueueClaimsService,
    @Inject(FACE_VERIFICATION_PROVIDER) private readonly provider: FaceVerificationProvider,
  ) {}

  // ---- automatic check ---------------------------------------------------

  /** MOD-68: opt-in; any shortfall or provider error leaves the request for a moderator. */
  @OnEvent(VERIFICATION_EVENTS.submitted)
  async onSubmitted({ requestId }: VerificationSubmittedEvent): Promise<void> {
    if (!this.config.get<boolean>('moderation.faceVerification.autoApprove')) return;
    try {
      const request = await this.prisma.verificationRequest.findUnique({ where: { id: requestId } });
      if (!request || request.status !== VerificationStatus.PENDING || !request.storageKey || !request.bucket)
        return;
      const rows = await this.prisma.photo.findMany({
        where: {
          id: { in: request.photoIds },
          deletedAt: null,
          moderationStatus: PhotoModerationStatus.APPROVED,
        },
        orderBy: { position: 'asc' },
        take: VERIFICATION_RULES.maxReferences,
      });
      if (!rows.length) return;
      const result = await this.provider.verify({
        selfie: { storageKey: request.storageKey, bucket: request.bucket },
        references: rows.map((p) => ({ storageKey: p.storageKey, bucket: p.bucket })),
      });
      const threshold =
        this.config.get<number>('moderation.faceVerification.autoApproveAt') ??
        VERIFICATION_RULES.autoApproveAt;
      const checked = await this.prisma.verificationRequest.update({
        where: { id: request.id },
        data: { provider: result.provider, similarity: result.similarity, faceCount: result.faces },
      });
      if (result.faces === 1 && result.similarity >= threshold) {
        await this.decide(checked, true, null, VerificationMethod.AUTOMATIC);
      }
    } catch (error) {
      this.logger.warn(
        `Automatic verification of ${requestId} failed, left for a moderator: ${(error as Error).message}`,
      );
    }
  }

  // ---- decision ----------------------------------------------------------

  async decide(
    request: VerificationRequest,
    approve: boolean,
    reason: string | null,
    method: VerificationMethod,
    moderator?: { actorId: string; meta: ClientMeta },
  ): Promise<VerificationRequest> {
    const now = new Date();
    const status = approve ? VerificationStatus.APPROVED : VerificationStatus.REJECTED;
    const decided = await this.prisma.$transaction(async (tx) => {
      const won = await tx.verificationRequest.updateMany({
        where: { id: request.id, status: VerificationStatus.PENDING },
        data: {
          status,
          method,
          reason: approve ? null : reason,
          reviewedById: moderator?.actorId ?? null,
          decidedAt: now,
        },
      });
      if (!won.count) throw new ModerationError(ModerationErrorCode.ALREADY_RESOLVED);
      if (approve) {
        await tx.profile.updateMany({
          where: { userId: request.userId },
          data: { verifiedAt: now, verifiedPhotoIds: request.photoIds },
        });
      }
      await this.claims.drop(QueueItemType.VERIFICATION, [request.id], tx);
      await this.audit.record(
        {
          actorId: moderator?.actorId ?? null,
          action: approve ? AdminAuditAction.VERIFICATION_APPROVE : AdminAuditAction.VERIFICATION_REJECT,
          entityType: AdminAuditEntity.VERIFICATION,
          entityId: request.id,
          before: { status: request.status },
          after: { status, reason, method, userId: request.userId, similarity: request.similarity },
          actorIp: moderator?.meta.ip,
          userAgent: moderator?.meta.userAgent,
        },
        tx,
      );
      return tx.verificationRequest.findUniqueOrThrow({ where: { id: request.id } });
    });
    this.events.emit(VERIFICATION_EVENTS.decided, {
      requestId: request.id,
      userId: request.userId,
      approved: approve,
    } satisfies VerificationDecidedEvent);
    return decided;
  }
}
