import { REPORT_DETAILS_MAX, ReportReason, ReportStatus } from '@repo/core';

/** SAF-28 and moderation actions that close a flag. */
export enum UserFlagResolution {
  CLEAR = 'CLEAR',
  DISMISS = 'DISMISS',
  RESTORE = 'RESTORE',
  WARN = 'WARN',
  SUSPEND = 'SUSPEND',
  BAN = 'BAN',
}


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
  detailsMax: REPORT_DETAILS_MAX,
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


export const CONTACT_BLOCK_RULES = {
  /** SAF-49: bump when the pepper is rotated (SAF-56). */
  pepperVersion: '1',
  /** SAF-50. */
  maxHashes: 5000,
  /** SAF-54: members re-indexed per batch. */
  indexBatch: 500,
} as const;

