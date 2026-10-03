import {
  GetContentModerationCommand,
  RekognitionClient,
  StartContentModerationCommand,
  type GetContentModerationCommandOutput,
} from '@aws-sdk/client-rekognition';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Service } from '@core/s3/s3.service';
import { SCREENING_DEFAULTS, VIDEO_SCREENING_RULES, VideoScreeningProviderName } from '../moderation.constants';
import type { ScreeningLabel, ScreeningResult } from './photo-screening.provider';
import type { VideoScreeningInput, VideoScreeningProvider } from './video-screening.provider';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * MOD-73: Rekognition Video `StartContentModeration` on the S3 object, then
 * `GetContentModeration` polled until it finishes. The object must live in AWS
 * S3 in the Rekognition region (MinIO in development uses the stub). Labels
 * come per timestamp; the highest confidence per label name wins.
 */
@Injectable()
export class RekognitionVideoProvider implements VideoScreeningProvider {
  readonly name = VideoScreeningProviderName.REKOGNITION;
  private client: RekognitionClient | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly s3: S3Service,
  ) {}

  async screen({ storageKey, bucket }: VideoScreeningInput): Promise<ScreeningResult> {
    const started = await this.getClient().send(
      new StartContentModerationCommand({
        Video: { S3Object: this.s3.s3ObjectRef(storageKey, bucket) },
        MinConfidence: SCREENING_DEFAULTS.reviewAt,
      }),
    );
    if (!started.JobId) throw new Error('Rekognition returned no video moderation job id');

    const deadline = Date.now() + VIDEO_SCREENING_RULES.timeoutMs;
    const best = new Map<string, ScreeningLabel>();
    let nextToken: string | undefined;
    while (Date.now() < deadline) {
      const page: GetContentModerationCommandOutput = await this.getClient().send(
        new GetContentModerationCommand({ JobId: started.JobId, NextToken: nextToken, SortBy: 'NAME' }),
      );
      if (page.JobStatus === 'IN_PROGRESS') {
        await sleep(VIDEO_SCREENING_RULES.pollIntervalMs);
        continue;
      }
      if (page.JobStatus !== 'SUCCEEDED') throw new Error(`Video moderation ${page.JobStatus}: ${page.StatusMessage ?? ''}`);
      for (const item of page.ModerationLabels ?? []) {
        const label = item.ModerationLabel;
        if (!label?.Name) continue;
        const confidence = label.Confidence ?? 0;
        const seen = best.get(label.Name);
        if (!seen || seen.confidence < confidence) {
          best.set(label.Name, { name: label.Name, parent: label.ParentName ?? '', confidence });
        }
      }
      if (!page.NextToken) return { provider: this.name, labels: [...best.values()], faces: null };
      nextToken = page.NextToken;
    }
    throw new Error(`Video moderation timed out after ${VIDEO_SCREENING_RULES.timeoutMs} ms`);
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
