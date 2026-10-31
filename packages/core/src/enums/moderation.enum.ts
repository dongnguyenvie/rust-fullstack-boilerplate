/**
 * Moderation queue, sanction, appeal and verification vocabularies (moderation.md).
 * Stored as strings in the database and exposed as OpenAPI string enums by the API.
 */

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

/** A moderator's decision on a queued photo or verification request. */
export enum ModerationDecision {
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

/** MOD-60: the poses a selfie can ask for; the apps label each in EN and VI. */
export enum VerificationPose {
  PEACE_SIGN = 'PEACE_SIGN',
  THUMBS_UP = 'THUMBS_UP',
  HAND_ON_CHIN = 'HAND_ON_CHIN',
  WAVE = 'WAVE',
  TOUCH_NOSE = 'TOUCH_NOSE',
  COVER_ONE_EYE = 'COVER_ONE_EYE',
}

export enum MemberVerificationStatus {
  NONE = 'NONE',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum VerificationMethod {
  MANUAL = 'MANUAL',
  AUTOMATIC = 'AUTOMATIC',
}
