import { BadRequestException, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  FileFeatureType,
  MemberStatus,
  ModerationErrorCode,
  HOUR_MS,
  PhotoModerationStatus,
  MemberVerificationStatus,
  VerificationPose,
} from '@repo/core';
import type { VerificationRequest } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { FilesService } from '@modules/files';
import { PhotosService } from '@modules/photos';
import { isBadgeValid } from '@modules/profiles';
import type { MyVerification, VerificationStart, VerificationUpload } from '../dtos/verification.dto';
import { ModerationError } from '../moderation.errors';
import { VERIFICATION_RULES, VerificationStatus } from '../verification.constants';
import { VERIFICATION_EVENTS, type VerificationSubmittedEvent } from '../moderation.events';

const POSES = Object.values(VerificationPose);

/**
 * The member's side of selfie verification (MOD-60..63): start with a random
 * pose, upload the selfie, submit it to the queue, and read the own status.
 * Submitting emits `verification.submitted` for the automatic check (MOD-68).
 */
@Injectable()
export class VerificationSubmissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
    private readonly files: FilesService,
    private readonly photos: PhotosService,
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

  // ---- internals ---------------------------------------------------------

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
}
