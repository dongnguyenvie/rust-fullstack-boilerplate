import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { FileFeatureType, PROFILE_VIDEO_LIMITS } from '@repo/core';
import type { Prisma, ProfileVideo } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { FilesService } from '@modules/files/files.service';
import { ConfirmVideoUploadInput, CreateVideoUploadInput, ProfileVideoOutput } from './dtos/profile-video.dto';
import { PHOTO_ERRORS, PhotoModerationStatus, VIDEO_EVENTS, type VideoUploadedEvent } from './photos.constants';
import { PhotosService } from './photos.service';

const EXTENSIONS: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
};

/**
 * The profile video (PRO-150..154): one per member, uploaded through `files`
 * like photos and screened by moderation (MOD-71). A confirmed upload replaces
 * the previous video at once.
 */
@Injectable()
export class ProfileVideosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
    private readonly photos: PhotosService,
    private readonly events: EventEmitter2,
  ) {}

  async createUpload(userId: string, input: CreateVideoUploadInput) {
    this.check(input.contentType, input.sizeBytes, input.durationMs);
    const upload = await this.files.createPresignedUpload(
      {
        filename: `video.${EXTENSIONS[input.contentType]}`,
        contentType: input.contentType,
        fileSize: input.sizeBytes,
        featureType: FileFeatureType.PROFILE_VIDEO,
        isPublic: false,
      },
      userId,
    );
    return { uploadId: upload.file.id, uploadUrl: upload.uploadUrl, expiresAt: upload.expiresAt };
  }

  async confirmUpload(userId: string, input: ConfirmVideoUploadInput): Promise<ProfileVideoOutput> {
    const existing = await this.prisma.profileVideo.findFirst({ where: { fileId: input.uploadId, userId } });
    if (existing) return this.toDto(existing);

    const file = await this.files.confirmUpload(input.uploadId, userId);
    if (file.featureType !== FileFeatureType.PROFILE_VIDEO) {
      throw this.error('This upload is not a profile video.');
    }
    this.check(file.contentType, file.size, input.durationMs);

    const result = await this.prisma.$transaction(async (tx) => {
      await this.lockMember(tx, userId);
      const again = await tx.profileVideo.findFirst({ where: { fileId: file.id, userId } });
      if (again) return { video: again, created: false };
      if (!(await this.files.attach(file.id, userId, tx))) {
        throw new ConflictException('This upload is no longer available.');
      }
      await this.retire(userId, tx);
      const video = await tx.profileVideo.create({
        data: {
          userId,
          fileId: file.id,
          storageKey: file.key,
          bucket: file.bucket,
          contentType: file.contentType,
          sizeBytes: file.size,
          durationMs: input.durationMs,
          width: input.width,
          height: input.height,
          moderationStatus: PhotoModerationStatus.PENDING,
        },
      });
      return { video, created: true };
    });

    if (result.created) {
      const event: VideoUploadedEvent = {
        videoId: result.video.id,
        userId,
        storageKey: result.video.storageKey,
        bucket: result.video.bucket,
      };
      this.events.emit(VIDEO_EVENTS.uploaded, event);
    }
    return this.toDto(result.video);
  }

  async delete(userId: string): Promise<boolean> {
    await this.prisma.$transaction(async (tx) => {
      await this.lockMember(tx, userId);
      if (!(await this.retire(userId, tx))) {
        throw new NotFoundException({ code: PHOTO_ERRORS.notFound, message: 'Video not found.' });
      }
    });
    return true;
  }

  /** MOD-71 / MOD-7: the purge takes a video still `REJECTED` off the profile. False when it is already gone. */
  async removeRejected(videoId: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const video = await tx.profileVideo.findFirst({
        where: { id: videoId, deletedAt: null, moderationStatus: PhotoModerationStatus.REJECTED },
      });
      if (!video) return false;
      await tx.profileVideo.update({ where: { id: video.id }, data: { deletedAt: new Date() } });
      await this.files.release(video.fileId, tx);
      return true;
    });
  }

  /** The owner's video in any status (PRO-153). */
  async myVideo(userId: string): Promise<ProfileVideoOutput | null> {
    const row = await this.prisma.profileVideo.findFirst({ where: { userId, deletedAt: null } });
    return row ? this.toDto(row) : null;
  }

  /** What other members may see: the `APPROVED` video per user; users without one are absent. */
  async visibleVideos(userIds: string[]): Promise<Map<string, ProfileVideoOutput>> {
    const result = new Map<string, ProfileVideoOutput>();
    if (!userIds.length) return result;
    const rows = await this.prisma.profileVideo.findMany({
      where: { userId: { in: userIds }, deletedAt: null, moderationStatus: PhotoModerationStatus.APPROVED },
    });
    for (const row of rows) result.set(row.userId, this.toDto(row));
    return result;
  }

  /** Same URL rules as photos (PRO-39). */
  url(video: Pick<ProfileVideoOutput, 'storageKey' | 'bucket'>): Promise<string> {
    return this.photos.url(video);
  }

  /** Soft-deletes the member's current video and hands its file to the cleanup. */
  private async retire(userId: string, tx: Prisma.TransactionClient): Promise<boolean> {
    const current = await tx.profileVideo.findMany({ where: { userId, deletedAt: null } });
    for (const row of current) {
      await tx.profileVideo.update({ where: { id: row.id }, data: { deletedAt: new Date() } });
      await this.files.release(row.fileId, tx);
    }
    return current.length > 0;
  }

  /** PRO-150: type, size and the client-measured duration. */
  private check(contentType: string, sizeBytes: number, durationMs: number) {
    if (
      !(PROFILE_VIDEO_LIMITS.contentTypes as readonly string[]).includes(contentType) ||
      sizeBytes > PROFILE_VIDEO_LIMITS.maxBytes ||
      durationMs > PROFILE_VIDEO_LIMITS.maxDurationMs
    ) {
      throw this.error('Videos must be MP4, QuickTime or WebM, up to 30 MB and 15 seconds.');
    }
  }

  private async lockMember(tx: Prisma.TransactionClient, userId: string) {
    const key = `videos:${userId}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
  }

  private error(message: string) {
    return new BadRequestException({ code: PHOTO_ERRORS.videoInvalid, message });
  }

  private toDto(row: ProfileVideo): ProfileVideoOutput {
    return {
      id: row.id,
      durationMs: row.durationMs,
      width: row.width,
      height: row.height,
      contentType: row.contentType,
      sizeBytes: row.sizeBytes,
      moderationStatus: row.moderationStatus as PhotoModerationStatus,
      rejectionReason: row.rejectionReason,
      createdAt: row.createdAt,
      storageKey: row.storageKey,
      bucket: row.bucket,
    };
  }
}
