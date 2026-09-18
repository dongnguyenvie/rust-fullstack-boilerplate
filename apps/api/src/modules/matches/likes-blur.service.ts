import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import sharp from 'sharp';
import { S3Service } from '@core/s3/s3.service';
import { LIKES_YOU_BLUR_SIGMA, LIKES_YOU_BLUR_WIDTH_PX } from './matches.constants';

/**
 * Server-made blurred thumbnails for the free likes-you view (MAT-27). The
 * object key is a hash of the photo id, so neither the key nor the URL names a
 * member or the original photo; the result is cached in storage.
 */
@Injectable()
export class LikesBlurService {
  private readonly logger = new Logger(LikesBlurService.name);

  constructor(private readonly s3: S3Service) {}

  /** Signed URL of the blurred copy, made on first use. Null when the photo cannot be read or storage is down. */
  async previewUrl(photo: { id: string; storageKey: string; bucket: string }): Promise<string | null> {
    const key = `likes-blur/${createHash('sha256').update(photo.id).digest('hex').slice(0, 40)}.jpg`;
    try {
      if (!(await this.s3.getObjectMetadata(key))) await this.make(photo, key);
      return (await this.s3.createPresignedDownloadUrl({ key })).url;
    } catch (error) {
      this.logger.warn(`Blur for a liker photo failed: ${(error as Error).message}`);
      return null;
    }
  }

  private async make(photo: { storageKey: string; bucket: string }, key: string): Promise<void> {
    const source = await this.s3.createPresignedDownloadUrl({ key: photo.storageKey, bucket: photo.bucket });
    const original = await fetch(source.url);
    if (!original.ok) throw new Error(`source read ${original.status}`);
    const blurred = await sharp(Buffer.from(await original.arrayBuffer()))
      .rotate()
      .resize({ width: LIKES_YOU_BLUR_WIDTH_PX })
      .blur(LIKES_YOU_BLUR_SIGMA)
      .jpeg({ quality: 40 })
      .toBuffer();
    const upload = await this.s3.createPresignedUploadUrl({ key, contentType: 'image/jpeg', contentLength: blurred.length });
    const put = await fetch(upload.url, {
      method: 'PUT',
      headers: { 'content-type': 'image/jpeg', 'content-length': String(blurred.length) },
      body: new Uint8Array(blurred),
    });
    if (!put.ok) throw new Error(`blur write ${put.status}`);
  }
}
