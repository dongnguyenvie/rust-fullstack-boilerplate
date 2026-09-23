import { DetectModerationLabelsCommand, RekognitionClient, type Image } from '@aws-sdk/client-rekognition';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import sharp from 'sharp';
import { S3Service } from '@core/s3/s3.service';
import { PhotoScreeningProviderName, SCREENING_DEFAULTS } from '../moderation.constants';
import type { PhotoScreeningProvider, ScreeningInput, ScreeningResult } from './photo-screening.provider';

/**
 * MOD-3: AWS Rekognition `DetectModerationLabels` at `MinConfidence = 50`.
 *
 * The object is read through a signed URL and sent as `Bytes`, so the same
 * code works with MinIO in development and S3 in production; it is
 * re-encoded as an EXIF-free JPEG of at most 2048 px to stay under the 5 MB
 * `Bytes` limit. When the image cannot be decoded (e.g. HEIC without libheif)
 * and the bucket is on AWS, Rekognition reads it from S3 directly.
 */
@Injectable()
export class RekognitionProvider implements PhotoScreeningProvider {
  readonly name = PhotoScreeningProviderName.REKOGNITION;
  private readonly logger = new Logger(RekognitionProvider.name);
  private client: RekognitionClient | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly s3: S3Service,
  ) {}

  async screen(input: ScreeningInput): Promise<ScreeningResult> {
    const image = await this.image(input);
    const result = await this.getClient().send(
      new DetectModerationLabelsCommand({ Image: image, MinConfidence: SCREENING_DEFAULTS.reviewAt }),
    );
    const labels = (result.ModerationLabels ?? []).map((label) => ({
      name: label.Name ?? '',
      parent: label.ParentName ?? '',
      confidence: label.Confidence ?? 0,
    }));
    return { provider: this.name, labels };
  }

  private async image({ storageKey, bucket }: ScreeningInput): Promise<Image> {
    const { url } = await this.s3.createPresignedDownloadUrl({ key: storageKey, bucket, expiresIn: 120 });
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Reading ${storageKey} failed with HTTP ${response.status}`);
    const raw = Buffer.from(await response.arrayBuffer());
    try {
      const bytes = await sharp(raw)
        .rotate()
        .resize({ width: SCREENING_DEFAULTS.maxSidePx, height: SCREENING_DEFAULTS.maxSidePx, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer();
      return { Bytes: bytes };
    } catch (error) {
      if (raw.length <= SCREENING_DEFAULTS.maxBytes) return { Bytes: raw };
      if (this.config.get<string>('storage.endpoint')) throw error;
      this.logger.warn(`Re-encoding ${storageKey} failed, screening from S3: ${(error as Error).message}`);
      return { S3Object: { Bucket: bucket, Name: storageKey } };
    }
  }

  private getClient(): RekognitionClient {
    if (this.client) return this.client;
    const region =
      this.config.get<string>('REKOGNITION_REGION') || this.config.get<string>('storage.region') || 'us-east-1';
    const accessKeyId = this.config.get<string>('REKOGNITION_ACCESS_KEY_ID');
    const secretAccessKey = this.config.get<string>('REKOGNITION_SECRET_ACCESS_KEY');
    // Without dedicated keys, the default AWS credential chain applies (instance role, AWS_* env).
    this.client = new RekognitionClient({
      region,
      ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}),
    });
    return this.client;
  }
}
