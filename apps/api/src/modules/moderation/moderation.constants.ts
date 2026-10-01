import { registerEnumType } from '@nestjs/graphql';
import { ReportResolution, ReportStatus, SafetyPriority } from '../safety/safety.constants';

/** What a `PhotoReview` screens (MOD-3, MOD-11, MOD-71). */
export enum PhotoReviewKind {
  PROFILE = 'PROFILE',
  CHAT = 'CHAT',
  /** MOD-71: a profile video. */
  VIDEO = 'VIDEO',
}

/** Queue state of one screening; the photo's public status stays `PENDING` while `NEEDS_REVIEW` (PRO-24). */
export enum PhotoReviewStatus {
  SCREENING = 'SCREENING',
  NEEDS_REVIEW = 'NEEDS_REVIEW',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum PhotoDecision {
  APPROVE = 'APPROVE',
  REJECT = 'REJECT',
}

/**
 * moderation.md Actions. `dismiss`, `approve_photo` and `reject_photo` are
 * queue decisions, not sanctions. `CLEAR_CONTENT` blanks one profile text field.
 */
export enum ModerationActionType {
  WARN = 'WARN',
  SUSPEND = 'SUSPEND',
  BAN = 'BAN',
  RESTORE = 'RESTORE',
  CLEAR_CONTENT = 'CLEAR_CONTENT',
}

/** `clear_content`: the profile text fields a moderator can blank. */
export enum ClearableField {
  BIO = 'BIO',
  JOB_TITLE = 'JOB_TITLE',
  COMPANY = 'COMPANY',
  SCHOOL = 'SCHOOL',
  /** PRO-145: every prompt answer (rows in `profile_prompts`, not a column). */
  PROMPTS = 'PROMPTS',
}

/** `profiles` column behind each text `ClearableField`. */
export const CLEARABLE_COLUMN = {
  [ClearableField.BIO]: 'bio',
  [ClearableField.JOB_TITLE]: 'jobTitle',
  [ClearableField.COMPANY]: 'company',
  [ClearableField.SCHOOL]: 'school',
} as const satisfies Record<Exclude<ClearableField, ClearableField.PROMPTS>, string>;

/** MOD-12: what a claim holds. */
export enum QueueItemType {
  PHOTO = 'PHOTO',
  REPORT = 'REPORT',
  VERIFICATION = 'VERIFICATION',
}

export enum ReportDecision {
  DISMISS = 'DISMISS',
  ACTION = 'ACTION',
}

/** MOD-15: how a dismissed report is stored. */
export enum DismissReason {
  NOT_A_VIOLATION = 'NOT_A_VIOLATION',
  NO_ACTION = 'NO_ACTION',
}

/** ACC-70: the identity value a ban-list hash was made from. */
export enum BanEntryKind {
  EMAIL = 'EMAIL',
  PROVIDER_SUBJECT = 'PROVIDER_SUBJECT',
  PHONE = 'PHONE',
}

/** MOD-81: what the sign-in refusal says about appealing the sanction. */
export enum AppealStatus {
  NONE = 'NONE',
  PENDING = 'PENDING',
  UPHELD = 'UPHELD',
  OVERTURNED = 'OVERTURNED',
  UNAVAILABLE = 'UNAVAILABLE',
}

/** MOD-85. */
export enum AppealDecision {
  UPHOLD = 'UPHOLD',
  OVERTURN = 'OVERTURN',
}

/** MOD-72: `VIDEO_SCREENING_PROVIDER`. */
export enum VideoScreeningProviderName {
  STUB = 'stub',
  REKOGNITION = 'rekognition',
}

/** MOD-73: Rekognition video moderation polling. */
export const VIDEO_SCREENING_RULES = {
  pollIntervalMs: 5_000,
  timeoutMs: 5 * 60 * 1000,
} as const;

export enum PhotoScreeningProviderName {
  STUB = 'stub',
  REKOGNITION = 'rekognition',
}

registerEnumType(PhotoReviewKind, { name: 'PhotoReviewKind', description: 'Profile photo, chat photo or profile video (MOD-11, MOD-71)' });
registerEnumType(PhotoReviewStatus, { name: 'PhotoReviewStatus', description: 'Screening state of a photo (MOD-3..6)' });
registerEnumType(PhotoDecision, { name: 'PhotoDecision', description: 'Moderator decision on a queued photo' });
registerEnumType(ModerationActionType, { name: 'ModerationActionType', description: 'Sanction or its lifting (moderation.md Actions)' });
registerEnumType(ClearableField, { name: 'ClearableField', description: 'Profile text field `clear_content` blanks' });
registerEnumType(QueueItemType, { name: 'QueueItemType', description: 'Moderator queue item a claim holds (MOD-12)' });
registerEnumType(ReportDecision, { name: 'ReportDecision', description: 'Dismiss a report or act on its target (MOD-15)' });
registerEnumType(DismissReason, { name: 'DismissReason', description: 'How a dismissed report is stored (MOD-15)' });
registerEnumType(AppealStatus, { name: 'AppealStatus', description: 'State of a ban or suspension appeal (MOD-81)' });
registerEnumType(AppealDecision, { name: 'AppealDecision', description: 'Moderator decision on an appeal (MOD-85)' });
registerEnumType(BanEntryKind, { name: 'BanEntryKind', description: 'Identity kind behind a ban-list hash (ACC-70)' });
// Safety's queue enums, registered here because only the admin queues expose them.
registerEnumType(ReportStatus, { name: 'ReportStatus', description: 'Moderation state of a report' });
registerEnumType(ReportResolution, { name: 'ReportResolution', description: 'How moderation closed a report (MOD-15)' });
registerEnumType(SafetyPriority, { name: 'ModerationPriority', description: 'Queue priority (MOD-13)' });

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
  appealMessageMin: 20,
  appealMessageMax: 2000,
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

export const MODERATION_ERRORS = {
  notFound: 'NOT_FOUND',
  noteRequired: 'NOTE_REQUIRED',
  invalidDuration: 'INVALID_DURATION',
  actionRequired: 'ACTION_REQUIRED',
  alreadyResolved: 'ALREADY_RESOLVED',
  invalidTarget: 'INVALID_TARGET',
  reasonRequired: 'REASON_REQUIRED',
  fieldRequired: 'FIELD_REQUIRED',
  claimed: 'CLAIMED',
  notEligible: 'NOT_ELIGIBLE',
  alreadyVerified: 'ALREADY_VERIFIED',
  alreadyPending: 'ALREADY_PENDING',
  noApprovedPhoto: 'NO_APPROVED_PHOTO',
  tooManyAttempts: 'TOO_MANY_ATTEMPTS',
  uploadMissing: 'UPLOAD_MISSING',
  appealTokenInvalid: 'APPEAL_TOKEN_INVALID',
  alreadyAppealed: 'ALREADY_APPEALED',
  messageLength: 'MESSAGE_LENGTH',
  rateLimited: 'RATE_LIMITED',
} as const;

/** Reason keys written by the pipeline itself (MOD-5, MOD-6, MOD-9). */
export const SCREENING_REASONS = {
  failed: 'screening_failed',
  noFace: 'no_face',
  reupload: 'reupload_of_rejected',
} as const;

export type ModerationErrorCode = (typeof MODERATION_ERRORS)[keyof typeof MODERATION_ERRORS];

/** Domain events, emitted after commit. */
export const MODERATION_EVENTS = {
  photoDecided: 'moderation.photoDecided',
  actionTaken: 'moderation.actionTaken',
} as const;

export interface PhotoDecidedEvent {
  reviewId: string;
  kind: PhotoReviewKind;
  userId: string;
  photoId: string | null;
  messageId: string | null;
  videoId: string | null;
  status: PhotoReviewStatus;
  automatic: boolean;
}

export interface ModerationActionEvent {
  actionId: string;
  userId: string;
  type: ModerationActionType;
  reason: string;
  expiresAt: Date | null;
}

export interface ScreenPhotoJob {
  reviewId: string;
}

export interface EndSuspensionJob {
  userId: string;
  actionId: string;
}
