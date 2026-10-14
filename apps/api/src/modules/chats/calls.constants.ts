import { CallStatus, HOUR_MS } from '@repo/core';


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

