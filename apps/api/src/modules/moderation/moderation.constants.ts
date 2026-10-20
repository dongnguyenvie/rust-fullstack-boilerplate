import { registerEnumType } from '@nestjs/graphql';
import { APPEAL_MESSAGE, ClearableField } from '@repo/core';

/** `profiles` column behind each text `ClearableField`. */
export const CLEARABLE_COLUMN = {
  [ClearableField.BIO]: 'bio',
  [ClearableField.JOB_TITLE]: 'jobTitle',
  [ClearableField.COMPANY]: 'company',
  [ClearableField.SCHOOL]: 'school',
} as const satisfies Record<Exclude<ClearableField, ClearableField.PROMPTS>, string>;

/** ACC-70: the identity value a ban-list hash was made from. */
export enum BanEntryKind {
  EMAIL = 'EMAIL',
  PROVIDER_SUBJECT = 'PROVIDER_SUBJECT',
  PHONE = 'PHONE',
}

/** MOD-73: Rekognition video moderation polling. */
export const VIDEO_SCREENING_RULES = {
  pollIntervalMs: 5_000,
  timeoutMs: 5 * 60 * 1000,
} as const;

/** Backend of photo screening, video screening (MOD-72 `VIDEO_SCREENING_PROVIDER`) and face verification. */
export enum ScreeningProviderName {
  STUB = 'stub',
  REKOGNITION = 'rekognition',
}

registerEnumType(BanEntryKind, {
  name: 'BanEntryKind',
  description: 'Identity kind behind a ban-list hash (ACC-70)',
});
// Safety's queue enums, registered here because only the admin queues expose them.

export const MODERATION_RULES = {
  /** MOD-16: sanction notes. */
  noteMin: 10,
  noteMax: 2000,
  reasonMax: 64,
  /** moderation.md Actions: suspend for 1–90 days. */
  suspendDaysMin: 1,
  suspendDaysMax: 90,
  /** MOD-9: automatic rejections that flag the member, and the window. */
  autoRejectionsToFlag: 3,
  autoRejectionsWindowH: 24,
  /** MOD-12: a claim lasts this long after the holder's last claim call. */
  claimMinutes: 30,
  /** MOD-9: dHash bits that may differ for a re-upload to count as the rejected photo. */
  reuploadMaxDistance: 10,
  /** MOD-7: days a rejected image is kept as evidence before the purge deletes it. */
  rejectedRetentionDays: 30,
  /** MOD-5: a face counts at this confidence. */
  faceMinConfidence: 90,
  /** Signed URL lifetime for queue and evidence images. */
  imageUrlTtlS: 10 * 60,
  pageSizeMax: 100,
  /** MOD-82: appeal message length. */
  appealMessageMin: APPEAL_MESSAGE.min,
  appealMessageMax: APPEAL_MESSAGE.max,
  /** MOD-81: appeal token lifetime. */
  appealTokenTtlS: 30 * 60,
  /** MOD-82: submissions per IP per window. */
  appealRateMax: 5,
  appealRateWindowS: 60 * 60,
  /** MOD-84: reports shown with an appeal. */
  appealReportsShown: 20,
} as const;

/** MOD-80: a ban with this reason cannot be appealed in the app (MOD-18). */
export const UNAPPEALABLE_REASON = 'underage';
/** MOD-86: reason key of the restore an overturn runs. */
export const APPEAL_OVERTURNED_REASON = 'appeal_overturned';

/**
 * MOD-4 defaults; each can be overridden by env (MOD-29). Confidences are the
 * provider's 0–100 scale, applied to top-level labels.
 */
export const SCREENING_DEFAULTS = {
  rejectAt: 90,
  reviewAt: 50,
  /** Top-level labels that reject at `rejectAt`. Old and new Rekognition taxonomies both listed. */
  rejectLabels: ['Explicit Nudity', 'Explicit', 'Sexual Activity', 'Violence'],
  /** Rekognition `Bytes` limit; larger images are downscaled first. */
  maxBytes: 5 * 1024 * 1024,
  maxSidePx: 2048,
} as const;

/** Reason keys written by the pipeline itself (MOD-5, MOD-6, MOD-9). */
export const SCREENING_REASONS = {
  failed: 'screening_failed',
  noFace: 'no_face',
  reupload: 'reupload_of_rejected',
} as const;

/** MOD-67: the selfie purge runs daily at 03:30 (CRON_TIME_ZONE). */
export const SELFIE_PURGE_SCHEDULE = '0 30 3 * * *';
