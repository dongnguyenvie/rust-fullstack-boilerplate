import { ReportContext, ReportReason, ModerationPriority, UserFlagType } from '@repo/core';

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
  priority: ModerationPriority;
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
