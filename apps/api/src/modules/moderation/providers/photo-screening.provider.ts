/** DI token for the screening backend, chosen by `PHOTO_SCREENING_PROVIDER` (MOD-29). */
export const PHOTO_SCREENING_PROVIDER = 'PHOTO_SCREENING_PROVIDER';

export interface ScreeningLabel {
  name: string;
  /** Empty for a top-level label. */
  parent: string;
  /** 0–100. */
  confidence: number;
}

export interface ScreeningInput {
  storageKey: string;
  bucket: string;
  /** EXIF-free JPEG ≤ 2048 px prepared by the job; without it the provider reads the object itself. */
  bytes?: Buffer;
  /** MOD-5: also count faces (profile main photo). */
  detectFaces?: boolean;
}

export interface ScreeningResult {
  provider: string;
  labels: ScreeningLabel[];
  /** Faces at confidence ≥ 90 when `detectFaces` was asked, else null. */
  faces: number | null;
}

/** Returns moderation labels (and faces) for a stored object; throws on a provider failure (the job retries, MOD-6). */
export interface PhotoScreeningProvider {
  readonly name: string;
  screen(input: ScreeningInput): Promise<ScreeningResult>;
}
