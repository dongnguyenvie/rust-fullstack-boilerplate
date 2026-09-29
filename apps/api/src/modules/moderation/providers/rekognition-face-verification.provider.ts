import { CompareFacesCommand, DetectFacesCommand, RekognitionClient } from '@aws-sdk/client-rekognition';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@core/s3/s3.service';
import { screeningJpeg } from '@modules/photos/photo-image';
import { MODERATION_RULES, SCREENING_DEFAULTS } from '../moderation.constants';
import { FaceVerificationProviderName } from '../verification.constants';
import type {
  FaceVerificationInput,
  FaceVerificationProvider,
  FaceVerificationResult,
  StoredImage,
} from './face-verification.provider';

/**
 * MOD-69: `DetectFaces` on the selfie, then `CompareFaces` (selfie as source)
 * against each reference; the best similarity wins. Credentials as the photo
 * screening provider.
 */
@Injectable()
export class RekognitionFaceVerificationProvider implements FaceVerificationProvider {
  readonly name = FaceVerificationProviderName.REKOGNITION;
  private client: RekognitionClient | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly s3: S3Service,
  ) {}

  async verify({ selfie, references }: FaceVerificationInput): Promise<FaceVerificationResult> {
    const source = await this.bytes(selfie);
    const detected = await this.getClient().send(new DetectFacesCommand({ Image: { Bytes: source }, Attributes: ['DEFAULT'] }));
    const faces = (detected.FaceDetails ?? []).filter((f) => (f.Confidence ?? 0) >= MODERATION_RULES.faceMinConfidence).length;
    if (faces !== 1) return { provider: this.name, faces, similarity: 0 };

    let similarity = 0;
    for (const reference of references) {
      const result = await this.getClient().send(
        new CompareFacesCommand({
          SourceImage: { Bytes: source },
          TargetImage: { Bytes: await this.bytes(reference) },
          SimilarityThreshold: 0,
          QualityFilter: 'AUTO',
        }),
      );
      for (const match of result.FaceMatches ?? []) similarity = Math.max(similarity, match.Similarity ?? 0);
    }
    return { provider: this.name, faces, similarity };
  }

  /** EXIF-free JPEG of at most 2048 px, read through a signed URL (works with MinIO and S3). */
  private async bytes({ storageKey, bucket }: StoredImage): Promise<Buffer> {
    const { url } = await this.s3.createPresignedDownloadUrl({ key: storageKey, bucket, expiresIn: 120 });
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Reading ${storageKey} failed with HTTP ${response.status}`);
    return screeningJpeg(Buffer.from(await response.arrayBuffer()), SCREENING_DEFAULTS.maxSidePx);
  }

  private getClient(): RekognitionClient {
    if (this.client) return this.client;
    const region =
      this.config.get<string>('REKOGNITION_REGION') || this.config.get<string>('storage.region') || 'us-east-1';
    const accessKeyId = this.config.get<string>('REKOGNITION_ACCESS_KEY_ID');
    const secretAccessKey = this.config.get<string>('REKOGNITION_SECRET_ACCESS_KEY');
    this.client = new RekognitionClient({
      region,
      ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}),
    });
    return this.client;
  }
}
