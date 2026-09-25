import { DetectFacesCommand, DetectModerationLabelsCommand, RekognitionClient, type Image } from '@aws-sdk/client-rekognition';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@core/s3/s3.service';
import { screeningJpeg } from '@modules/photos/photo-image';
import { MODERATION_RULES, PhotoScreeningProviderName, SCREENING_DEFAULTS } from '../moderation.constants';
import type { PhotoScreeningProvider, ScreeningInput, ScreeningResult } from './photo-screening.provider';

/**
 * MOD-3: AWS Rekognition `DetectModerationLabels` at `MinConfidence = 50`,
 * plus `DetectFaces` when asked (MOD-5).
 *
 * The job normally passes the image as an EXIF-free JPEG of at most 2048 px
 * (under the 5 MB `Bytes` limit). Without it the object is read through a
 * signed URL, so the same code works with MinIO in development and S3 in
 * production; when it cannot be decoded and the bucket is on AWS, Rekognition
 * reads it from S3 directly.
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
    const image = input.bytes ? { Bytes: input.bytes } : await this.image(input);
    const [moderation, faces] = await Promise.all([
      this.getClient().send(new DetectModerationLabelsCommand({ Image: image, MinConfidence: SCREENING_DEFAULTS.reviewAt })),
      input.detectFaces ? this.getClient().send(new DetectFacesCommand({ Image: image, Attributes: ['DEFAULT'] })) : null,
    ]);
    const labels = (moderation.ModerationLabels ?? []).map((label) => ({
      name: label.Name ?? '',
      parent: label.ParentName ?? '',
      confidence: label.Confidence ?? 0,
    }));
    const faceCount = faces
      ? (faces.FaceDetails ?? []).filter((f) => (f.Confidence ?? 0) >= MODERATION_RULES.faceMinConfidence).length
      : null;
    return { provider: this.name, labels, faces: faceCount };
  }

  private async image({ storageKey, bucket }: ScreeningInput): Promise<Image> {
    const { url } = await this.s3.createPresignedDownloadUrl({ key: storageKey, bucket, expiresIn: 120 });
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Reading ${storageKey} failed with HTTP ${response.status}`);
    const raw = Buffer.from(await response.arrayBuffer());
    try {
      return { Bytes: await screeningJpeg(raw, SCREENING_DEFAULTS.maxSidePx) };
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
