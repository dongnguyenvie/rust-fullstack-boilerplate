import { Injectable } from '@nestjs/common';
import {
  ModerationErrorCode,
  ModerationDecision,
  QueueItemType,
  VerificationMethod,
  VerificationPose,
} from '@repo/core';
import type { VerificationRequest } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import type { ClientMeta } from '@core/auth/session.service';
import type { VerificationQueueItem } from '../dtos/verification.dto';
import type { AdminVerificationQueueOutput } from '../dtos/admin-verification-queue.output';
import type { QueueClaim } from '../dtos/moderation.dto';
import { ModerationError } from '../moderation.errors';
import { MODERATION_RULES } from '../moderation.constants';
import { decodeOffset, encodeOffset } from '../moderation.cursor';
import { VerificationRejectReason, VerificationStatus } from '../verification.constants';
import { QueueClaimsService } from './queue-claims.service';
import { VerificationDecisionService } from './verification-decision.service';

const REJECT_REASONS: string[] = Object.values(VerificationRejectReason);

/**
 * The moderator queue of selfie verifications (MOD-64, MOD-65): pending requests
 * oldest first with the selfie and the snapshot photos, and the manual decision
 * through `VerificationDecisionService`.
 */
@Injectable()
export class VerificationReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
    private readonly claims: QueueClaimsService,
    private readonly decisions: VerificationDecisionService,
  ) {}

  // ---- moderator queue ---------------------------------------------------

  /** MOD-64: pending requests, oldest first. */
  async queue(first = 20, after?: string | null): Promise<AdminVerificationQueueOutput> {
    const take = Math.min(Math.max(first, 1), MODERATION_RULES.pageSizeMax);
    const skip = decodeOffset(after);
    const rows = await this.prisma.verificationRequest.findMany({
      where: { status: VerificationStatus.PENDING },
      orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
      skip,
      take: take + 1,
    });
    const page = rows.slice(0, take);
    const claims = await this.claims.claimsFor(
      QueueItemType.VERIFICATION,
      page.map((r) => r.id),
    );
    const data = await this.toItems(page, claims);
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

  /** MOD-65. Refused while another moderator holds the item (MOD-12); the decision ends the claim. */
  async review(
    actorId: string,
    requestId: string,
    decision: ModerationDecision,
    reason: string | null | undefined,
    meta: ClientMeta,
  ): Promise<VerificationQueueItem> {
    const request = await this.prisma.verificationRequest.findUnique({ where: { id: requestId } });
    if (!request) throw new ModerationError(ModerationErrorCode.NOT_FOUND);
    if (request.status !== VerificationStatus.PENDING)
      throw new ModerationError(ModerationErrorCode.ALREADY_RESOLVED);
    const key = reason?.trim() || null;
    if (decision === ModerationDecision.REJECT && (!key || !REJECT_REASONS.includes(key))) {
      throw new ModerationError(ModerationErrorCode.REASON_REQUIRED);
    }
    await this.claims.assertFree(actorId, QueueItemType.VERIFICATION, [request.id]);
    const updated = await this.decisions.decide(
      request,
      decision === ModerationDecision.APPROVE,
      key,
      VerificationMethod.MANUAL,
      {
        actorId,
        meta,
      },
    );
    return (await this.toItems([updated], new Map()))[0]!;
  }

  // ---- internals ---------------------------------------------------------

  private async toItems(
    rows: VerificationRequest[],
    claims: Map<string, QueueClaim>,
  ): Promise<VerificationQueueItem[]> {
    if (!rows.length) return [];
    const userIds = [...new Set(rows.map((r) => r.userId))];
    const [users, photoRows, rejections] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, firstName: true, name: true },
      }),
      this.prisma.photo.findMany({
        where: { id: { in: [...new Set(rows.flatMap((r) => r.photoIds))] }, deletedAt: null },
        orderBy: { position: 'asc' },
      }),
      this.prisma.verificationRequest.groupBy({
        by: ['userId'],
        where: { userId: { in: userIds }, status: VerificationStatus.REJECTED },
        _count: { _all: true },
      }),
    ]);
    const nameOf = new Map(users.map((u) => [u.id, u.firstName?.trim() || u.name?.trim() || null]));
    const rejectedBy = new Map(rejections.map((r) => [r.userId, r._count._all]));
    const photoById = new Map(photoRows.map((p) => [p.id, p]));
    return Promise.all(
      rows.map(async (row) => {
        const photos = row.photoIds
          .map((id) => photoById.get(id))
          .filter((p): p is NonNullable<typeof p> => !!p)
          .sort((a, b) => a.position - b.position);
        const selfieUrl =
          row.storageKey && row.bucket && !row.selfieDeletedAt
            ? (
                await this.s3.createPresignedDownloadUrl({
                  key: row.storageKey,
                  bucket: row.bucket,
                  expiresIn: MODERATION_RULES.imageUrlTtlS,
                })
              ).url
            : null;
        return {
          id: row.id,
          userId: row.userId,
          userName: nameOf.get(row.userId) ?? null,
          pose: row.pose as VerificationPose,
          selfieUrl,
          photos: await Promise.all(
            photos.map(async (p) => ({
              id: p.id,
              url: (
                await this.s3.createPresignedDownloadUrl({
                  key: p.storageKey,
                  bucket: p.bucket,
                  expiresIn: MODERATION_RULES.imageUrlTtlS,
                })
              ).url,
            })),
          ),
          previousRejections: Math.max(
            (rejectedBy.get(row.userId) ?? 0) - (row.status === VerificationStatus.REJECTED ? 1 : 0),
            0,
          ),
          provider: row.provider,
          similarity: row.similarity,
          method: (row.method as VerificationMethod | null) ?? null,
          status: row.status,
          reason: row.reason,
          submittedAt: row.submittedAt,
          decidedAt: row.decidedAt,
          claim: claims.get(row.id) ?? null,
        };
      }),
    );
  }
}
