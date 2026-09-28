import { registerEnumType } from '@nestjs/graphql';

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
export enum SafetyPriority {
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

/** SAF-28 and moderation actions that close a flag. */
export enum UserFlagResolution {
  CLEAR = 'CLEAR',
  DISMISS = 'DISMISS',
  RESTORE = 'RESTORE',
  WARN = 'WARN',
  SUSPEND = 'SUSPEND',
  BAN = 'BAN',
}

registerEnumType(ReportReason, { name: 'ReportReason', description: 'Why a member is reported (safety.md Reasons)' });
registerEnumType(ReportContext, { name: 'ReportContext', description: 'Where a report was filed from (SAF-9)' });
registerEnumType(UserFlagType, { name: 'UserFlagType', description: 'Automatic safety flag on a member (moderation.md Flags)' });

/** Open reports: the ones that count toward auto-hide and that SAF-11 merges into. */
export const OPEN_REPORT_STATUSES: string[] = [ReportStatus.OPEN, ReportStatus.IN_REVIEW];

/** Reasons that put a report at `urgent` (moderation.md Queues). */
export const URGENT_REASONS: ReportReason[] = [ReportReason.UNDERAGE, ReportReason.HARASSMENT];

/**
 * Every hard rate limit in one place (SAF-15, SAF-24, SAF-25, SAF-27). Chats reads
 * `messages` as its CHA-30..32 numbers; swipes are enforced by `SafetySwipeGuard`.
 */
export const RATE_LIMITS = {
  /** SAF-24: like + super like + pass. */
  swipes: { perMinute: 60, perDay: 1000 },
  /** SAF-27: while a `LIKE_EVERYONE` flag is unresolved. */
  throttledSwipesPerHour: 20,
  /** CHA-30..32. */
  messages: {
    perMinute: 30,
    perConversationPerMinute: 20,
    perDay: 1000,
    photosPerHour: 10,
    spamConversations: 5,
    spamWindowS: 10 * 60,
  },
  /** SAF-15. */
  reportsPerDay: 10,
} as const;

export const SAFETY_RULES = {
  /** SAF-11: a repeat report inside this window adds its reason to the open one. */
  reportMergeDays: 30,
  /** SAF-12: messages copied into the evidence snapshot. */
  evidenceMessages: 50,
  detailsMax: 500,
  /** SAF-13 / MAT-34: how far back Past matches goes. */
  pastContactDays: 180,
  pastContactsMax: 100,
  /** SAF-18. */
  autoHideReporters: 3,
  autoHideWindowDays: 30,
  /** SAF-17. */
  lowTrustDismissed: 5,
  lowTrustWindowDays: 30,
  /** SAF-26. */
  likeRatioMinSwipes: 200,
  likeRatioWindowSwipes: 500,
  likeRatioThreshold: 0.95,
  likeRatioCheckEvery: 50,
  /** SAF-28: after `clear`, the ratio is ignored this long. */
  likeRatioClearDays: 30,
  /** CHA-66: "Send anyway" count that raises `OFFENSIVE_MESSAGES`, and its window. */
  sentAnywayFlagCount: 5,
  sentAnywayWindowDays: 7,
  /** CHA-65: `offensive_send_confirmations` rows are kept this long. */
  sentAnywayRetentionDays: 90,
} as const;

/** SAF-47..57: block contacts. */
export enum ContactKind {
  PHONE = 'PHONE',
  EMAIL = 'EMAIL',
}
registerEnumType(ContactKind, { name: 'ContactKind', description: 'What a contact hash was made from (SAF-49)' });

export const CONTACT_BLOCK_RULES = {
  /** SAF-49: bump when the pepper is rotated (SAF-56). */
  pepperVersion: '1',
  /** SAF-50. */
  maxHashes: 5000,
  /** SAF-54: members re-indexed per batch. */
  indexBatch: 500,
} as const;

export const SAFETY_ERRORS = {
  notFound: 'NOT_FOUND',
  invalidTarget: 'INVALID_TARGET',
  detailsRequired: 'DETAILS_REQUIRED',
  rateLimited: 'RATE_LIMITED',
  /** SAF-56. */
  pepperOutdated: 'PEPPER_OUTDATED',
  /** SAF-50. */
  invalidHashes: 'INVALID_HASHES',
} as const;
export type SafetyErrorCode = (typeof SAFETY_ERRORS)[keyof typeof SAFETY_ERRORS];

/** Domain events, emitted after commit. Moderation, notifications and analytics listen. */
export const SAFETY_EVENTS = {
  blocked: 'safety.blocked',
  reported: 'safety.reported',
  autoHidden: 'safety.autoHidden',
  flagged: 'safety.flagged',
  /** Internal: `SafetySwipeGuard` asks for a SAF-26 re-check every 50th swipe. */
  swipeCheckpoint: 'safety.swipeCheckpoint',
  /** Internal: a member hit a daily hard cap; the safety service raises a `RATE_LIMITED` flag. */
  capReached: 'safety.capReached',
} as const;

export interface CapReachedEvent {
  userId: string;
  cap: 'swipes.perDay' | 'reports.perDay' | 'messages.spam';
}

export interface BlockedEvent {
  blockerId: string;
  blockedId: string;
}

export interface ReportedEvent {
  reportId: string;
  reporterId: string;
  reportedId: string;
  reasons: ReportReason[];
  context: ReportContext;
  priority: SafetyPriority;
}

export interface AutoHiddenEvent {
  userId: string;
  reason: 'reports' | 'underage';
}

export interface FlaggedEvent {
  flagId: string;
  userId: string;
  type: UserFlagType;
}

export interface SwipeCheckpointEvent {
  userId: string;
}
