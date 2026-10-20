import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import {
  FileFeatureType,
  MemberStatus,
  ModerationErrorCode,
  DAY_MS,
  HOUR_MS,
  PhotoModerationStatus,
  ModerationDecision,
  QueueItemType,
  MemberVerificationStatus,
  VerificationMethod,
  VerificationPose,
} from '@repo/core';
import type { VerificationRequest } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { FilesService } from '@modules/files/files.service';
import { PhotosService } from '@modules/photos/photos.service';
import { isBadgeValid } from '@modules/profiles/profiles.constants';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users/users.events';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import type {
  MyVerification,
  VerificationQueueItem,
  VerificationStart,
  VerificationUpload,
} from '../dtos/verification.dto';
import type { AdminVerificationQueueOutput } from '../dtos/admin-verification-queue.output';
import type { QueueClaim } from '../dtos/moderation.dto';
import { ModerationError } from '../moderation.errors';
import { MODERATION_RULES } from '../moderation.constants';
import { decodeOffset, encodeOffset } from '../moderation.cursor';
import {
  FACE_VERIFICATION_PROVIDER,
  type FaceVerificationProvider,
} from '../providers/face-verification.provider';
import { VERIFICATION_RULES, VerificationRejectReason, VerificationStatus } from '../verification.constants';
import {
  VERIFICATION_EVENTS,
  type VerificationDecidedEvent,
  type VerificationSubmittedEvent,
} from '../moderation.events';
import { QueueClaimsService } from './queue-claims.service';

const POSES = Object.values(VerificationPose);
const REJECT_REASONS: string[] = Object.values(VerificationRejectReason);

/**
 * Selfie verification (MOD-60..70): the member's start / upload / submit steps,
 * the moderator queue, the optional automatic check and the selfie retention.
 */
@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly events: EventEmitter2,
    private readonly s3: S3Service,
    private readonly files: FilesService,
    private readonly photos: PhotosService,
    private readonly audit: AdminAuditService,
    private readonly claims: QueueClaimsService,
    @Inject(FACE_VERIFICATION_PROVIDER) private readonly provider: FaceVerificationProvider,
  ) {}

  // ---- member ------------------------------------------------------------

  /** MOD-60, MOD-61: checks eligibility and hands out a random pose. */
  async start(userId: string): Promise<VerificationStart> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { status: true } });
    if (user?.status !== MemberStatus.ACTIVE) throw new ModerationError(ModerationErrorCode.NOT_ELIGIBLE);

    const [profile, pending, rejected, main] = await Promise.all([
      this.prisma.profile.findUnique({
        where: { userId },
        select: { verifiedAt: true, verifiedPhotoIds: true },
      }),
      this.prisma.verificationRequest.findFirst({
        where: { userId, status: VerificationStatus.PENDING },
        select: { id: true },
      }),
      this.rejectedRecently(userId),
      this.mainPhotoId(userId),
    ]);
    if (isBadgeValid(profile, main)) throw new ModerationError(ModerationErrorCode.ALREADY_VERIFIED);
    if (pending) throw new ModerationError(ModerationErrorCode.ALREADY_PENDING);
    if (!main) throw new ModerationError(ModerationErrorCode.NO_APPROVED_PHOTO);
    if (rejected >= VERIFICATION_RULES.maxRejectedAttempts)
      throw new ModerationError(ModerationErrorCode.TOO_MANY_ATTEMPTS);

    const pose = POSES[Math.floor(Math.random() * POSES.length)] ?? VerificationPose.PEACE_SIGN;
    await this.prisma.verificationRequest.deleteMany({
      where: { userId, status: VerificationStatus.STARTED },
    });
    const request = await this.prisma.verificationRequest.create({ data: { userId, pose } });
    return { id: request.id, pose };
  }

  /** MOD-60: presigned PUT for the selfie of a started request; a retry replaces the earlier upload. */
  async createUpload(
    userId: string,
    requestId: string,
    contentType: string,
    sizeBytes: number,
  ): Promise<VerificationUpload> {
    const request = await this.owned(userId, requestId, VerificationStatus.STARTED);
    const upload = await this.files.createPresignedUpload(
      {
        filename: 'selfie.jpg',
        contentType,
        fileSize: sizeBytes,
        featureType: FileFeatureType.VERIFICATION_SELFIE,
        isPublic: false,
      },
      userId,
    );
    await this.prisma.verificationRequest.update({
      where: { id: request.id },
      data: { fileId: upload.file.id, storageKey: upload.file.key, bucket: upload.file.bucket },
    });
    return { uploadId: upload.file.id, uploadUrl: upload.uploadUrl, expiresAt: upload.expiresAt };
  }

  /** MOD-62: confirm the upload, snapshot the approved photos and queue the request; idempotent. */
  async submit(userId: string, requestId: string): Promise<MyVerification> {
    const request = await this.owned(userId, requestId);
    if (request.status !== VerificationStatus.STARTED) return this.mine(userId);
    if (!request.fileId) throw new ModerationError(ModerationErrorCode.UPLOAD_MISSING);
    try {
      await this.files.confirmUpload(request.fileId, userId);
    } catch (error) {
      if (error instanceof BadRequestException) throw new ModerationError(ModerationErrorCode.UPLOAD_MISSING);
      throw error;
    }
    const photoIds = [...((await this.photos.visiblePhotos([userId])).get(userId) ?? [])].map((p) => p.id);
    if (!photoIds.length) throw new ModerationError(ModerationErrorCode.NO_APPROVED_PHOTO);

    await this.prisma.$transaction(async (tx) => {
      if (
        await tx.verificationRequest.findFirst({
          where: { userId, status: VerificationStatus.PENDING },
          select: { id: true },
        })
      ) {
        throw new ModerationError(ModerationErrorCode.ALREADY_PENDING);
      }
      if (!(await this.files.attach(request.fileId!, userId, tx)))
        throw new ModerationError(ModerationErrorCode.UPLOAD_MISSING);
      await tx.verificationRequest.update({
        where: { id: request.id },
        data: { status: VerificationStatus.PENDING, photoIds, submittedAt: new Date() },
      });
    });
    const event: VerificationSubmittedEvent = { requestId: request.id };
    this.events.emit(VERIFICATION_EVENTS.submitted, event);
    return this.mine(userId);
  }

  /** MOD-63. */
  async mine(userId: string): Promise<MyVerification> {
    const [profile, main, latest, rejected] = await Promise.all([
      this.prisma.profile.findUnique({
        where: { userId },
        select: { verifiedAt: true, verifiedPhotoIds: true },
      }),
      this.mainPhotoId(userId),
      this.prisma.verificationRequest.findFirst({
        where: { userId, status: { not: VerificationStatus.STARTED } },
        orderBy: { createdAt: 'desc' },
      }),
      this.rejectedRecently(userId),
    ]);
    return {
      status: (latest?.status as MemberVerificationStatus | undefined) ?? MemberVerificationStatus.NONE,
      badge: isBadgeValid(profile, main),
      verifiedAt: profile?.verifiedAt ?? null,
      reason: latest?.status === VerificationStatus.REJECTED ? latest.reason : null,
      attemptsLeft: Math.max(VERIFICATION_RULES.maxRejectedAttempts - rejected, 0),
    };
  }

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
    const updated = await this.decide(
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

  // ---- retention ---------------------------------------------------------

  /** MOD-67: daily 03:30. Deletes selfies 30 days after the decision and stale started requests. */
  async purgeSelfies(): Promise<void> {
    try {
      const now = Date.now();
      await this.prisma.verificationRequest.deleteMany({
        where: {
          status: VerificationStatus.STARTED,
          createdAt: { lt: new Date(now - VERIFICATION_RULES.startedTtlH * HOUR_MS) },
        },
      });
      const due = await this.prisma.verificationRequest.findMany({
        where: {
          status: { in: [VerificationStatus.APPROVED, VerificationStatus.REJECTED] },
          selfieDeletedAt: null,
          decidedAt: { lt: new Date(now - VERIFICATION_RULES.selfieRetentionDays * DAY_MS) },
        },
        take: 200,
      });
      for (const request of due) await this.deleteSelfie(request);
    } catch (error) {
      this.logger.error(`Selfie purge failed: ${(error as Error).message}`);
    }
  }

  /** MOD-67: the account purge removes selfies and requests. */
  @OnEvent(USER_EVENTS.purged)
  async onPurged({ userId }: UserLifecycleEvent): Promise<void> {
    try {
      const requests = await this.prisma.verificationRequest.findMany({ where: { userId } });
      for (const request of requests) await this.deleteSelfie(request);
      await this.prisma.verificationRequest.deleteMany({ where: { userId } });
    } catch (error) {
      this.logger.error(`Verification purge for ${userId} failed: ${(error as Error).message}`);
    }
  }

  // ---- internals ---------------------------------------------------------

  private async decide(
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

  private async deleteSelfie(request: VerificationRequest): Promise<void> {
    if (request.storageKey && request.bucket && !request.selfieDeletedAt) {
      await this.s3.deleteObject(request.storageKey, request.bucket);
      if (request.fileId) await this.files.release(request.fileId);
    }
    await this.prisma.verificationRequest.updateMany({
      where: { id: request.id, selfieDeletedAt: null },
      data: { selfieDeletedAt: new Date() },
    });
  }

  private async owned(userId: string, id: string, status?: VerificationStatus): Promise<VerificationRequest> {
    const request = await this.prisma.verificationRequest.findFirst({ where: { id, userId } });
    if (!request) throw new ModerationError(ModerationErrorCode.NOT_FOUND);
    if (status && request.status !== status) throw new ModerationError(ModerationErrorCode.ALREADY_RESOLVED);
    return request;
  }

  private rejectedRecently(userId: string): Promise<number> {
    return this.prisma.verificationRequest.count({
      where: {
        userId,
        status: VerificationStatus.REJECTED,
        decidedAt: { gte: new Date(Date.now() - VERIFICATION_RULES.attemptsWindowH * HOUR_MS) },
      },
    });
  }

  private async mainPhotoId(userId: string): Promise<string | null> {
    const photo = await this.prisma.photo.findFirst({
      where: { userId, deletedAt: null, moderationStatus: PhotoModerationStatus.APPROVED },
      orderBy: { position: 'asc' },
      select: { id: true },
    });
    return photo?.id ?? null;
  }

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
