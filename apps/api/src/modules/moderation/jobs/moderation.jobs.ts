/**
 * ENG-102, ENG-476: the `moderation` queue (photo screening, MOD-3, and the suspension expiry),
 * its jobs and payloads; worker `./moderation.processor.ts`.
 */
export const MODERATION_QUEUE = 'moderation';

export const MODERATION_JOBS = {
  photoScreening: 'moderation.photo-screening',
  endSuspension: 'moderation.end-suspension',
} as const;

export interface ScreenPhotoJob {
  reviewId: string;
}

export interface EndSuspensionJob {
  userId: string;
  actionId: string;
}

export type ModerationJob = ScreenPhotoJob | EndSuspensionJob;
