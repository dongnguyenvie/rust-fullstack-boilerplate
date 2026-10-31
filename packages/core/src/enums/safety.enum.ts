/**
 * Report, flag and contact-block vocabularies (safety.md, moderation.md Queues).
 * Stored as strings in the database and exposed as OpenAPI string enums by the API.
 */

/** safety.md "Reasons". Stored upper-case; the clients map them to the EN / VI labels. */
export enum ReportReason {
  FAKE_PROFILE = 'FAKE_PROFILE',
  INAPPROPRIATE_PHOTOS = 'INAPPROPRIATE_PHOTOS',
  INAPPROPRIATE_MESSAGES = 'INAPPROPRIATE_MESSAGES',
  HARASSMENT = 'HARASSMENT',
  SPAM_SCAM = 'SPAM_SCAM',
  UNDERAGE = 'UNDERAGE',
  OFFLINE_BEHAVIOR = 'OFFLINE_BEHAVIOR',
  OTHER = 'OTHER',
}

/** SAF-9: where the report was filed from. `PAST_CONTACT` is Settings → Past matches (SAF-13). */
export enum ReportContext {
  PROFILE = 'PROFILE',
  CHAT = 'CHAT',
  MATCH = 'MATCH',
  PAST_CONTACT = 'PAST_CONTACT',
}

export enum ReportStatus {
  OPEN = 'OPEN',
  IN_REVIEW = 'IN_REVIEW',
  ACTIONED = 'ACTIONED',
  DISMISSED = 'DISMISSED',
}

/** MOD-15 / SAF-22: how moderation closed a report. */
export enum ReportResolution {
  NOT_A_VIOLATION = 'NOT_A_VIOLATION',
  NO_ACTION = 'NO_ACTION',
  WARN = 'WARN',
  SUSPEND = 'SUSPEND',
  BAN = 'BAN',
  RESTORE = 'RESTORE',
  CLEAR_CONTENT = 'CLEAR_CONTENT',
}

/** Moderation queue priority (MOD-13). */
export enum ModerationPriority {
  NORMAL = 'NORMAL',
  URGENT = 'URGENT',
}

/**
 * Automatic flags for moderators. `LIKE_EVERYONE` is the SAF-26 "suspected bot",
 * `RATE_LIMITED` a member who hit a daily hard cap or the CHA-32 spam check,
 * `AUTO_HIDDEN` SAF-18 / SAF-16.
 */
export enum UserFlagType {
  LIKE_EVERYONE = 'LIKE_EVERYONE',
  RATE_LIMITED = 'RATE_LIMITED',
  AUTO_HIDDEN = 'AUTO_HIDDEN',
  /** MOD-9: three automatic photo rejections in 24 h; raised by moderation. */
  PHOTO_REJECTIONS = 'PHOTO_REJECTIONS',
  /** CHA-66: repeated "Send anyway" on the chat "Are you sure?" prompt. */
  OFFENSIVE_MESSAGES = 'OFFENSIVE_MESSAGES',
}

/** SAF-47..57: block contacts. */
export enum ContactKind {
  PHONE = 'PHONE',
  EMAIL = 'EMAIL',
}
