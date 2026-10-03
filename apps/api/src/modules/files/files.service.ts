import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DELETABLE_FILE_STATUSES, FileFeatureType, FileStatus, PROFILE_VIDEO_LIMITS } from '@repo/core';
import { PrismaService } from '../@core/prisma/prisma.service';
import { S3Service } from '../@core/s3/s3.service';
import { storageKeys } from '../@core/s3/storage-keys';
import type { File as FileRecord, Prisma } from '../@core/prisma/generated';
import { CreatePresignedUploadInput, FileOutput, PHOTO_TYPES } from './files.dto';

const PHOTO_FEATURES: string[] = [
  FileFeatureType.PROFILE_PHOTO,
  FileFeatureType.CHAT_PHOTO,
  FileFeatureType.VERIFICATION_SELFIE,
  FileFeatureType.SUPPORT_SCREENSHOT,
];

const PRIVATE_FEATURES: string[] = [
  FileFeatureType.CHAT_PHOTO,
  FileFeatureType.PROFILE_VIDEO,
  FileFeatureType.CHAT_VOICE,
  FileFeatureType.VERIFICATION_SELFIE,
  FileFeatureType.SUPPORT_SCREENSHOT,
];

/** APP-15: support screenshots are smaller than the 10 MB photo cap. */
const MAX_BYTES: Partial<Record<string, number>> = { [FileFeatureType.SUPPORT_SCREENSHOT]: 5 * 1024 * 1024 };

/** CFS pending → client PUT → confirm flow, scoped to the uploading user. */
@Injectable()
export class FilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
  ) {}

  async createPresignedUpload(input: CreatePresignedUploadInput, userId: string) {
    const isPhoto = PHOTO_FEATURES.includes(input.featureType);
    const maxBytes = MAX_BYTES[input.featureType] ?? 10 * 1024 * 1024;
    if (
      isPhoto &&
      (!PHOTO_TYPES.includes(input.contentType) || input.fileSize > maxBytes)
    ) {
      throw new BadRequestException(`Photos must be JPEG, PNG, WebP or HEIC, up to ${maxBytes / 1024 / 1024} MB.`);
    }
    if (
      input.featureType === FileFeatureType.PROFILE_VIDEO &&
      (!(PROFILE_VIDEO_LIMITS.contentTypes as readonly string[]).includes(input.contentType) ||
        input.fileSize > PROFILE_VIDEO_LIMITS.maxBytes)
    ) {
      throw new BadRequestException('Videos must be MP4, QuickTime or WebM, up to 30 MB.');
    }
    // Chat photos and selfies stay private (presigned reads); profile photos follow the input flag.
    const isPublic = PRIVATE_FEATURES.includes(input.featureType) ? false : (input.isPublic ?? false);
    const presigned = await this.s3.createPresignedUploadUrl({
      folder: storageKeys.fileFolder(userId, input.featureType, input.folder),
      filename: input.filename,
      contentType: input.contentType,
      contentLength: input.fileSize,
      expiresIn: input.expiresIn,
      isPublic,
    });
    const record = await this.prisma.file.create({
      data: {
        ownerUserId: userId,
        key: presigned.key,
        bucket: presigned.bucket,
        originalName: input.filename,
        contentType: input.contentType,
        size: input.fileSize,
        folder: input.folder,
        featureType: input.featureType,
        isPublic,
        status: FileStatus.PENDING,
      },
    });
    return {
      file: this.toDto(record),
      uploadUrl: presigned.url,
      expiresIn: presigned.expiresIn,
      expiresAt: presigned.expiresAt,
    };
  }

  async confirmUpload(id: string, userId: string): Promise<FileOutput> {
    const record = await this.getOwned(id, userId);
    if (record.status === FileStatus.UPLOADED || record.status === FileStatus.ATTACHED) return this.toDto(record);
    if (record.status !== FileStatus.PENDING) throw new ConflictException('This upload is no longer available.');
    const meta = await this.s3.getObjectMetadata(record.key, record.bucket);
    if (!meta || meta.contentLength !== record.size || meta.contentType !== record.contentType) {
      throw new BadRequestException(
        'Uploaded file is missing or does not match the declared size and content type.',
      );
    }
    const won = await this.prisma.file.updateMany({
      where: { id, ownerUserId: userId, status: FileStatus.PENDING },
      data: { status: FileStatus.UPLOADED, etag: meta.etag },
    });
    const current = await this.getOwned(id, userId);
    if (!won.count && ![FileStatus.UPLOADED, FileStatus.ATTACHED].includes(current.status as FileStatus))
      throw new ConflictException('Upload changed while confirming.');
    return this.toDto(current);
  }

  async getFile(id: string, userId: string) {
    return this.toDto(await this.getOwned(id, userId));
  }

  async deleteFile(id: string, userId: string) {
    const record = await this.getOwned(id, userId);
    const retired = await this.prisma.file.updateMany({
      where: { id, ownerUserId: userId, status: { in: [...DELETABLE_FILE_STATUSES] } },
      data: { status: FileStatus.DELETED },
    });
    if (!retired.count)
      throw new ConflictException('An attached file cannot be deleted from the upload library.');
    // Keep the tombstone: a still-valid PUT may recreate bytes until its URL expires.
    // The orphan job deletes again after the maximum presign lifetime.
    await this.s3.deleteObject(record.key, record.bucket);
    return true;
  }

  /**
   * Claims a confirmed upload for a feature row, inside the caller's transaction.
   * Returns false when the file is not the caller's or is not `UPLOADED`.
   */
  async attach(id: string, userId: string, tx: Prisma.TransactionClient = this.prisma) {
    const claimed = await tx.file.updateMany({
      where: { id, ownerUserId: userId, status: FileStatus.UPLOADED },
      data: { status: FileStatus.ATTACHED },
    });
    return claimed.count > 0;
  }

  /**
   * Hands an attached file back to the orphan cleanup, which deletes the object
   * and the row on its next run after 24 h (counted from the upload).
   */
  async release(id: string, tx: Prisma.TransactionClient = this.prisma) {
    await tx.file.updateMany({
      where: { id, status: FileStatus.ATTACHED },
      data: { status: FileStatus.DELETED },
    });
  }

  /** Short-lived signed GET URL for a private object, or the public URL when the bucket is public. */
  async getReadUrl(key: string, bucket: string, isPublic = false, expiresIn?: number) {
    if (isPublic) return this.s3.getPublicUrl(key, bucket);
    return (await this.s3.createPresignedDownloadUrl({ key, bucket, expiresIn })).url;
  }

  async cleanupOrphans() {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const records = await this.prisma.file.findMany({
      where: { status: { in: [...DELETABLE_FILE_STATUSES] }, createdAt: { lt: cutoff } },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
    for (const record of records) {
      const retired = await this.prisma.file.updateMany({
        where: { id: record.id, status: { in: [...DELETABLE_FILE_STATUSES] } },
        data: { status: FileStatus.DELETED },
      });
      if (!retired.count) continue; // An owner won the claim; leave its object intact.
      await this.s3.deleteObject(record.key, record.bucket);
      await this.prisma.file.deleteMany({ where: { id: record.id, status: FileStatus.DELETED } });
    }
  }

  private async getOwned(id: string, userId: string) {
    const record = await this.prisma.file.findFirst({ where: { id, ownerUserId: userId } });
    if (!record) throw new NotFoundException('File not found.');
    return record;
  }

  toDto(record: FileRecord): FileOutput {
    return {
      ...record,
      featureType: record.featureType as FileFeatureType,
      status: record.status as FileStatus,
      url: record.isPublic ? this.s3.getPublicUrl(record.key, record.bucket) : undefined,
    };
  }
}
