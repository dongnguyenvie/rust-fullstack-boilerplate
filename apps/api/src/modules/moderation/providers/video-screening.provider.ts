import type { ScreeningResult } from './photo-screening.provider';

/** DI token for the video screening backend, chosen by `VIDEO_SCREENING_PROVIDER` (MOD-72). */
export const VIDEO_SCREENING_PROVIDER = 'VIDEO_SCREENING_PROVIDER';

export interface VideoScreeningInput {
  storageKey: string;
  bucket: string;
}

/**
 * Returns moderation labels for a stored clip, aggregated over the whole clip
 * (highest confidence per label, MOD-73); throws on a provider failure (the job retries, MOD-6).
 */
export interface VideoScreeningProvider {
  readonly name: string;
  screen(input: VideoScreeningInput): Promise<ScreeningResult>;
}
