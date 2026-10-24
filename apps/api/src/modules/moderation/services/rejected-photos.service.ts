import { Injectable, Logger } from '@nestjs/common';
import { DAY_MS, PhotoReviewKind, PhotoReviewStatus } from '@repo/core';
import type { PhotoReview } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import { storageKeys } from '@core/s3/storage-keys';
import { PhotosService, ProfileVideosService } from '@modules/photos';
import { MODERATION_RULES } from '../moderation.constants';
import { safely } from '../utils/photo-screening.util';

/**
 * Rejected images (MOD-7): a rejected image is copied aside as evidence and
 * deleted 30 days later, when a profile photo or video that is still rejected
 * is also taken off the profile.
 */
@Injectable()
export class RejectedPhotosService {
  // Logs keep the context of the service this was split from.
  private readonly logger = new Logger('PhotoScreeningService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
    private readonly photos: PhotosService,
    private readonly videos: ProfileVideosService,
  ) {}

  /** Copies a rejected image under `moderation/rejected/`, where neither the owner nor the file cleanup removes it. */
  async hold(review: PhotoReview): Promise<void> {
    if (review.heldKey) return;
    const heldKey = storageKeys.heldRejection(review.id);
    await this.s3.copyObject(review.storageKey, review.bucket, heldKey, review.bucket);
    await this.prisma.photoReview.update({
      where: { id: review.id },
      data: { heldKey, heldBucket: review.bucket },
    });
  }

  /**
   * 30 days after a rejection: delete the held copy, and take a profile photo
   * that is still rejected off the profile (its original goes with the file
   * cleanup). The review row and its hash stay for MOD-9. Report evidence
   * under `evidence/` is a separate copy and is not touched.
   */
  async purgeRejected(): Promise<void> {
    await safely(this.logger, async () => {
      const cutoff = new Date(Date.now() - MODERATION_RULES.rejectedRetentionDays * DAY_MS);
      const rows = await this.prisma.photoReview.findMany({
        where: { status: PhotoReviewStatus.REJECTED, purgedAt: null, updatedAt: { lt: cutoff } },
        orderBy: { updatedAt: 'asc' },
        take: 500,
      });
      let purged = 0;
      for (const row of rows) {
        try {
          if (row.heldKey) await this.s3.deleteObject(row.heldKey, row.heldBucket ?? row.bucket);
          if (row.kind === PhotoReviewKind.PROFILE && row.photoId)
            await this.photos.removeRejected(row.photoId);
          if (row.kind === PhotoReviewKind.VIDEO && row.videoId)
            await this.videos.removeRejected(row.videoId);
          await this.prisma.photoReview.update({ where: { id: row.id }, data: { purgedAt: new Date() } });
          purged++;
        } catch (error) {
          this.logger.warn(`Purging rejected photo ${row.id} failed: ${(error as Error).message}`);
        }
      }
      if (purged) this.logger.log(`Purged ${purged} rejected photo(s)`);
    });
  }
}
