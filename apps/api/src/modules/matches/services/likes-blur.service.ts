import { Injectable, Logger } from '@nestjs/common';
import sharp from 'sharp';
import { S3Service } from '@core/s3/s3.service';
import { storageKeys } from '@core/s3/storage-keys';
import { LIKES_YOU_BLUR_SIGMA, LIKES_YOU_BLUR_WIDTH_PX } from '../matches.constants';

/**
 * Server-made blurred thumbnails for the free likes-you view (MAT-27). The
 * object key hashes the photo id, so neither the key nor the URL names the
 * original photo; it sits under the owner's `derived/<userId>/` prefix and is
 * deleted with the photo and with the account. The result is cached in storage.
 */
@Injectable()
export class LikesBlurService {
  private readonly logger = new Logger(LikesBlurService.name);

  constructor(private readonly s3: S3Service) {}

  /** Signed URL of the blurred copy, made on first use. Null when the photo cannot be read or storage is down. */
  async previewUrl(
    userId: string,
    photo: { id: string; storageKey: string; bucket: string },
  ): Promise<string | null> {
    const key = storageKeys.blur(userId, photo.id);
    try {
      if (!(await this.s3.getObjectMetadata(key))) await this.make(photo, key);
      return (await this.s3.createPresignedDownloadUrl({ key })).url;
    } catch (error) {
      this.logger.warn(`Blur for a liker photo failed: ${(error as Error).message}`);
      return null;
    }
  }

  private async make(photo: { storageKey: string; bucket: string }, key: string): Promise<void> {
    const original = await this.s3.getObjectBytes(photo.storageKey, photo.bucket);
    const blurred = await sharp(original)
      .rotate()
      .resize({ width: LIKES_YOU_BLUR_WIDTH_PX })
      .blur(LIKES_YOU_BLUR_SIGMA)
      .jpeg({ quality: 40 })
      .toBuffer();
    await this.s3.putObject(key, blurred, 'image/jpeg');
  }
}
