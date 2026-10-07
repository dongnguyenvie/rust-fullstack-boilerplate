import { HOUR_MS } from '@repo/core';

export enum MatchEndedReason {
  UNMATCH = 'unmatch',
  BLOCK = 'block',
  DELETED = 'deleted',
  BANNED = 'banned',
  /** MAT-62: nobody wrote before `expires_at`. */
  EXPIRED = 'expired',
}

/** MAT-22: matches per page. */
export const MATCHES_PAGE_SIZE = 30;
export const MATCHES_PAGE_MAX = 50;

/** MAT-12: cap on the unseen-match replay list. */
export const UNSEEN_MATCHES_MAX = 50;
/** MAT-28: Gold likes-you cards per page. */
export const LIKES_YOU_PAGE_SIZE = 20;
export const LIKES_YOU_PAGE_MAX = 50;
/** MAT-27: blurred tiles shown to members without the entitlement. */
export const LIKES_YOU_PREVIEW_COUNT = 10;
/** MAT-27: width of the server-made blur. */
export const LIKES_YOU_BLUR_WIDTH_PX = 48;
export const LIKES_YOU_BLUR_SIGMA = 8;

/** MAT-60..65: expiring matches. */
export const MATCH_EXPIRY = {
  windowMs: 48 * HOUR_MS,
  extendMs: 24 * HOUR_MS,
  /** MAT-65: the reminder push goes out this long before `expires_at`. */
  reminderLeadMs: 3 * HOUR_MS,
  /** MAT-62: the backstop sweep ends at most this many due matches per run. */
  sweepBatch: 500,
} as const;

/** MAT-62: delayed job at `expires_at`; the job id carries the time so an extend gets a new job. */
export interface ExpireMatchJob {
  matchId: string;
  /** `expires_at` in ms when the job was scheduled. */
  expiresAt: number;
}

