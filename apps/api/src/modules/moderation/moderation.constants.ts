import { registerEnumType } from '@nestjs/graphql';
import { ReportResolution, ReportStatus, SafetyPriority } from '../safety/safety.constants';

/** What a `PhotoReview` screens (MOD-3, MOD-11). */
export enum PhotoReviewKind {
  PROFILE = 'PROFILE',
  CHAT = 'CHAT',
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

/** moderation.md Actions. `dismiss`, `approve_photo` and `reject_photo` are queue decisions, not sanctions. */
export enum ModerationActionType {
  WARN = 'WARN',
  SUSPEND = 'SUSPEND',
  BAN = 'BAN',
  RESTORE = 'RESTORE',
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

export enum PhotoScreeningProviderName {
  STUB = 'stub',
  REKOGNITION = 'rekognition',
}

registerEnumType(PhotoReviewKind, { name: 'PhotoReviewKind', description: 'Profile or chat photo (MOD-11)' });
registerEnumType(PhotoReviewStatus, { name: 'PhotoReviewStatus', description: 'Screening state of a photo (MOD-3..6)' });
registerEnumType(PhotoDecision, { name: 'PhotoDecision', description: 'Moderator decision on a queued photo' });
registerEnumType(ModerationActionType, { name: 'ModerationActionType', description: 'Sanction or its lifting (moderation.md Actions)' });
registerEnumType(ReportDecision, { name: 'ReportDecision', description: 'Dismiss a report or act on its target (MOD-15)' });
registerEnumType(DismissReason, { name: 'DismissReason', description: 'How a dismissed report is stored (MOD-15)' });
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
  /** Signed URL lifetime for queue and evidence images. */
  imageUrlTtlS: 10 * 60,
  pageSizeMax: 100,
} as const;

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
