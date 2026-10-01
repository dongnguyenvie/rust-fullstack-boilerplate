import type { CallFieldsFragment, CallJoinFieldsFragment, VideoCallSettingsFieldsFragment } from '~/graphql/graphql';

export type CallItem = CallFieldsFragment;
export type CallJoin = CallJoinFieldsFragment;
export type VideoCallSettings = VideoCallSettingsFieldsFragment;

/** CHA-110, CHA-113, CHA-119: timings, mirrored from the API's calls.constants.ts. */
export const CALL_RING_MS = 30_000;
export const CALL_KEEP_ALIVE_MS = 20_000;
/** CHA-113: a provider connection down this long ends the call. */
export const CALL_DROP_MS = 20_000;
/** CHA-119: "Not available right now" / "No answer" / "Call ended" stay this long. */
export const CALL_NOTICE_MS = 2000;
/** A little grace on top of the ring before the caller gives up on its own. */
export const CALL_RING_GRACE_MS = 5000;

/**
 * Why the call screen is closing, shown in place of the call: declined and
 * missed for the caller (CHA-119), ended for both (CHA-115: never why), and
 * the camera / microphone refusal (CHA-120), which stays until closed.
 */
export type CallNotice = 'declined' | 'missed' | 'ended' | 'permission';

/** The call on this device's screen, with its provider join (CHA-105). */
export interface CallSession {
  call: CallItem;
  join: CallJoin | null;
  notice: CallNotice | null;
}

/** API codes from `startCall` with their own message under `calls.errors.*`. */
export const START_ERRORS: Record<string, string> = {
  CALLS_LOCKED: 'calls.errors.locked',
  CALL_BUSY: 'calls.errors.busy',
  RATE_LIMITED: 'calls.errors.rateLimited',
  NOT_FOUND: 'calls.errors.unavailable',
  NETWORK: 'calls.errors.network',
};

export function callPhoto(other: CallItem['other']): string | null {
  return other?.photos[0]?.url ?? null;
}

/** CHA-114, CHA-119: `mm:ss`; minutes keep counting past the hour. */
export function formatCallDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  return `${String(minutes).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
