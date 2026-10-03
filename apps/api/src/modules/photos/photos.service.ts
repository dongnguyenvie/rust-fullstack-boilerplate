import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { FileFeatureType } from '@repo/core';
import type { Photo, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import { storageKeys } from '@core/s3/storage-keys';
import { FilesService } from '@modules/files/files.service';
import { PhotoOutput } from './dtos/photo.dto';
import { CreatePhotoUploadInput, ConfirmPhotoUploadInput } from './dtos/photo-upload.dto';
import {
  PHOTO_CONTENT_TYPES,
  PHOTO_ERRORS,
  PHOTO_EVENTS,
  PHOTO_MAX_BYTES,
  PHOTO_MIN_SIDE_PX,
  PHOTOS_MAX,
  PHOTOS_MIN,
  PhotoModerationStatus,
  type PhotoUploadedEvent,
} from './photos.constants';

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
};

/**
 * Profile photos (PRO-20..27): presigned upload through `files`, ordering,
 * soft delete, and the moderation status that M4 screening fills in.
 *
 * Every write that changes the photo set runs under a per-member advisory lock,
 * so two concurrent confirms, or a confirm racing a delete, cannot produce a
 * duplicate or gapped `position`.
 */
@Injectable()
export class PhotosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
    private readonly config: ConfigService,
    private readonly events: EventEmitter2,
    private readonly s3: S3Service,
  ) {}

  async createUpload(userId: string, input: CreatePhotoUploadInput) {
    if (
      !(PHOTO_CONTENT_TYPES as readonly string[]).includes(input.contentType) ||
      input.sizeBytes > PHOTO_MAX_BYTES
    ) {
      throw this.error(PHOTO_ERRORS.invalid, 'Photos must be JPEG, PNG, WebP or HEIC, up to 10 MB.');
    }
    if ((await this.countActive(userId)) >= PHOTOS_MAX) {
      throw this.error(PHOTO_ERRORS.max, `A profile holds at most ${PHOTOS_MAX} photos.`);
    }
    const upload = await this.files.createPresignedUpload(
      {
        filename: `photo.${EXTENSIONS[input.contentType]}`,
        contentType: input.contentType,
        fileSize: input.sizeBytes,
        featureType: FileFeatureType.PROFILE_PHOTO,
        isPublic: false, // MOD-1: originals are never publicly readable.
      },
      userId,
    );
    return { uploadId: upload.file.id, uploadUrl: upload.uploadUrl, expiresAt: upload.expiresAt };
  }

  async confirmUpload(userId: string, input: ConfirmPhotoUploadInput): Promise<PhotoOutput> {
    if (Math.min(input.width, input.height) < PHOTO_MIN_SIDE_PX) {
      throw this.error(PHOTO_ERRORS.invalid, `The shortest side must be at least ${PHOTO_MIN_SIDE_PX} px.`);
    }
    // Idempotent: a retried confirm returns the photo the first one created.
    const existing = await this.prisma.photo.findFirst({ where: { fileId: input.uploadId, userId } });
    if (existing) return this.toDto(existing);

    // Checks the object exists with the declared size and type (S3 metadata read).
    const file = await this.files.confirmUpload(input.uploadId, userId);
    if (file.featureType !== FileFeatureType.PROFILE_PHOTO) {
      throw this.error(PHOTO_ERRORS.invalid, 'This upload is not a profile photo.');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      await this.lockMember(tx, userId);
      const again = await tx.photo.findFirst({ where: { fileId: file.id, userId } });
      if (again) return { photo: again, created: false };
      const count = await this.countActive(userId, tx);
      if (count >= PHOTOS_MAX) {
        throw this.error(PHOTO_ERRORS.max, `A profile holds at most ${PHOTOS_MAX} photos.`);
      }
      if (!(await this.files.attach(file.id, userId, tx))) {
        throw new ConflictException('This upload is no longer available.');
      }
      const position = Math.min(input.position ?? count, count);
      if (position < count) {
        await tx.photo.updateMany({
          where: { userId, deletedAt: null, position: { gte: position } },
          data: { position: { increment: 1 } },
        });
      }
      const photo = await tx.photo.create({
        data: {
          userId,
          fileId: file.id,
          storageKey: file.key,
          bucket: file.bucket,
          position,
          width: input.width,
          height: input.height,
          contentType: file.contentType,
          sizeBytes: file.size,
          // MOD-1: every photo starts pending; moderation's screening job decides.
          moderationStatus: PhotoModerationStatus.PENDING,
        },
      });
      return { photo, created: true };
    });

    if (result.created) {
      const event: PhotoUploadedEvent = {
        photoId: result.photo.id,
        userId,
        fileId: result.photo.fileId,
        storageKey: result.photo.storageKey,
        bucket: result.photo.bucket,
        moderationStatus: result.photo.moderationStatus as PhotoModerationStatus,
      };
      this.events.emit(PHOTO_EVENTS.uploaded, event);
    }
    return this.toDto(result.photo);
  }

  async reorder(userId: string, photoIds: string[]): Promise<PhotoOutput[]> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockMember(tx, userId);
      const current = await tx.photo.findMany({ where: { userId, deletedAt: null }, select: { id: true } });
      const ids = new Set(current.map((p) => p.id));
      if (
        photoIds.length !== ids.size ||
        new Set(photoIds).size !== photoIds.length ||
        photoIds.some((id) => !ids.has(id))
      ) {
        throw this.error(PHOTO_ERRORS.invalidOrder, 'The list must be exactly your current photos.');
      }
      // No unique index on position, so rows can be rewritten in place.
      for (const [position, id] of photoIds.entries()) {
        await tx.photo.update({ where: { id }, data: { position } });
      }
      const rows = await tx.photo.findMany({ where: { userId, deletedAt: null }, orderBy: { position: 'asc' } });
      return rows.map((row) => this.toDto(row));
    });
  }

  async delete(userId: string, photoId: string): Promise<boolean> {
    await this.prisma.$transaction(async (tx) => {
      await this.lockMember(tx, userId);
      const photo = await tx.photo.findFirst({ where: { id: photoId, userId, deletedAt: null } });
      if (!photo) throw new NotFoundException({ code: PHOTO_ERRORS.notFound, message: 'Photo not found.' });

      // Removing a rejected photo never lowers the usable count (PRO-23).
      if (photo.moderationStatus !== PhotoModerationStatus.REJECTED && (await this.minimumApplies(userId, tx))) {
        const usable = await tx.photo.count({
          where: { userId, deletedAt: null, moderationStatus: { not: PhotoModerationStatus.REJECTED } },
        });
        if (usable - 1 < PHOTOS_MIN) {
          throw this.error(PHOTO_ERRORS.min, `A profile needs at least ${PHOTOS_MIN} photos.`);
        }
      }

      await tx.photo.update({ where: { id: photo.id }, data: { deletedAt: new Date() } });
      await this.compactPositions(userId, tx);
      // The files orphan cleanup removes the storage object in the background.
      await this.files.release(photo.fileId, tx);
    });
    await this.deleteBlur(userId, photoId);
    return true;
  }

  /**
   * MOD-7: moderation's purge removes a photo still `REJECTED` 30 days after
   * the decision; the file cleanup then deletes the original. False when the
   * owner already deleted it.
   */
  async removeRejected(photoId: string): Promise<boolean> {
    let ownerId: string | null = null;
    const removedPhoto = await this.prisma.$transaction(async (tx) => {
      const photo = await tx.photo.findFirst({
        where: { id: photoId, deletedAt: null, moderationStatus: PhotoModerationStatus.REJECTED },
      });
      if (!photo) return false;
      ownerId = photo.userId;
      await this.lockMember(tx, photo.userId);
      const removed = await tx.photo.updateMany({ where: { id: photo.id, deletedAt: null }, data: { deletedAt: new Date() } });
      if (!removed.count) return false;
      await this.compactPositions(photo.userId, tx);
      await this.files.release(photo.fileId, tx);
      return true;
    });
    if (removedPhoto && ownerId) await this.deleteBlur(ownerId, photoId);
    return removedPhoto;
  }

  /** Best-effort: the blurred 'Likes You' copy dies with its photo (it is remade on demand). */
  private async deleteBlur(userId: string, photoId: string): Promise<void> {
    await this.s3.deleteObject(storageKeys.blur(userId, photoId)).catch(() => undefined);
  }

  /** All of the owner's photos, every status, in order (PRO-25). */
  async myPhotos(userId: string): Promise<PhotoOutput[]> {
    const rows = await this.prisma.photo.findMany({
      where: { userId, deletedAt: null },
      orderBy: { position: 'asc' },
    });
    return rows.map((row) => this.toDto(row));
  }

  /**
   * What other members may see (PRO-25, MOD-2): `APPROVED` photos only, in
   * position order, keyed by user id. Users without approved photos are absent
   * from the map. For profiles, discovery cards and match lists.
   */
  async visiblePhotos(userIds: string[]): Promise<Map<string, PhotoOutput[]>> {
    const result = new Map<string, PhotoOutput[]>();
    if (!userIds.length) return result;
    const rows = await this.prisma.photo.findMany({
      where: { userId: { in: userIds }, deletedAt: null, moderationStatus: PhotoModerationStatus.APPROVED },
      orderBy: [{ userId: 'asc' }, { position: 'asc' }],
    });
    for (const row of rows) {
      const list = result.get(row.userId) ?? [];
      list.push(this.toDto(row));
      result.set(row.userId, list);
    }
    return result;
  }

  /** Short-lived signed GET URL, or `PHOTO_CDN_URL/<key>` when a CDN fronts the bucket. */
  async url(photo: Pick<PhotoOutput, 'storageKey' | 'bucket'>): Promise<string> {
    const cdn = this.config.get<string>('PHOTO_CDN_URL');
    if (cdn) {
      const encoded = photo.storageKey.split('/').map(encodeURIComponent).join('/');
      return `${cdn.replace(/\/+$/, '')}/${encoded}`;
    }
    return this.files.getReadUrl(photo.storageKey, photo.bucket);
  }

  /** Rewrites positions 0..n-1 in the current order. Also for moderation when it removes a photo. */
  async compactPositions(userId: string, tx: Prisma.TransactionClient) {
    const rows = await tx.photo.findMany({
      where: { userId, deletedAt: null },
      orderBy: { position: 'asc' },
      select: { id: true, position: true },
    });
    for (const [position, row] of rows.entries()) {
      if (row.position !== position) await tx.photo.update({ where: { id: row.id }, data: { position } });
    }
  }

  private countActive(userId: string, tx: Prisma.TransactionClient = this.prisma) {
    return tx.photo.count({ where: { userId, deletedAt: null } });
  }

  /** PRO-23 applies once onboarding is complete; during onboarding a member may delete freely. */
  private async minimumApplies(userId: string, tx: Prisma.TransactionClient): Promise<boolean> {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { onboardingCompletedAt: true } });
    return !!user?.onboardingCompletedAt;
  }

  private async lockMember(tx: Prisma.TransactionClient, userId: string) {
    const key = `photos:${userId}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
  }

  private error(code: string, message: string) {
    return new BadRequestException({ code, message });
  }

  private toDto(row: Photo): PhotoOutput {
    return {
      id: row.id,
      position: row.position,
      width: row.width,
      height: row.height,
      contentType: row.contentType,
      sizeBytes: row.sizeBytes,
      moderationStatus: row.moderationStatus as PhotoModerationStatus,
      rejectionReason: row.rejectionReason,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      storageKey: row.storageKey,
      bucket: row.bucket,
    };
  }
}
