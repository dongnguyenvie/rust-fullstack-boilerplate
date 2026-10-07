import { registerEnumType } from '@nestjs/graphql';
import { HOUR_MS } from '@repo/core';

/** CHA-108. `ENDED`, `DECLINED`, `CANCELLED` and `MISSED` are final. */
export enum CallStatus {
  RINGING = 'RINGING',
  ONGOING = 'ONGOING',
  ENDED = 'ENDED',
  DECLINED = 'DECLINED',
  CANCELLED = 'CANCELLED',
  MISSED = 'MISSED',
}

/** Why a call ended other than a hang-up (CHA-102, CHA-113, CHA-115). */
export enum CallEndReason {
  LOCKED = 'LOCKED',
  UNAVAILABLE = 'UNAVAILABLE',
  DROPPED = 'DROPPED',
  TIME_LIMIT = 'TIME_LIMIT',
}

/** CHA-118: what `callEvents` delivers. */
export enum CallEventType {
  RINGING = 'RINGING',
  ACCEPTED = 'ACCEPTED',
  DECLINED = 'DECLINED',
  CANCELLED = 'CANCELLED',
  MISSED = 'MISSED',
  ENDED = 'ENDED',
  /** CHA-102: a member turned video calls on or off. */
  SETTINGS_CHANGED = 'SETTINGS_CHANGED',
}

registerEnumType(CallStatus, { name: 'CallStatus', description: 'Video call state (CHA-108)' });
registerEnumType(CallEndReason, {
  name: 'CallEndReason',
  description: 'Why a call ended without a hang-up (CHA-113, CHA-115)',
});
registerEnumType(CallEventType, { name: 'CallEventType', description: 'Video call event (CHA-118)' });

export const ACTIVE_CALL_STATUSES: string[] = [CallStatus.RINGING, CallStatus.ONGOING];

export const CALL_LIMITS = {
  /** CHA-110. */
  ringMs: 30_000,
  /** CHA-113. */
  keepAliveMs: 20_000,
  staleMs: 60_000,
  maxDurationMs: 2 * HOUR_MS,
  /** CHA-105. */
  tokenTtlS: 2 * 60,
  /** CHA-109. */
  startsPerHour: 10,
  startsPerConversationPerHour: 5,
} as const;

/** Delayed `chats.call-timeout` job: re-checks the call when it runs. */
export interface CallTimeoutJob {
  callId: string;
  /** `ring`: still ringing after 30 s → MISSED; `limit`: still ongoing after 2 h → ENDED. */
  kind: 'ring' | 'limit';
}

