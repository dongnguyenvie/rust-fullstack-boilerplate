/**
 * Chat and video call vocabularies (chat.md).
 * Stored as strings in the database and exposed as OpenAPI string enums by the API.
 */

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

/** CHA-118: what `callChanged` delivers. */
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

/** CHA-5: one type per message. */
export enum MessageKind {
  TEXT = 'TEXT',
  PHOTO = 'PHOTO',
  /** CHA-70..75. */
  GIF = 'GIF',
  /** CHA-80..85. */
  VOICE = 'VOICE',
  /** CHA-114: a video call log entry, written by the server. */
  CALL = 'CALL',
}

/** CHA-11 as the sender sees it. `delivered` is Later (see chat.md CHA-11). */
export enum MessageStatus {
  SENDING = 'SENDING',
  SENT = 'SENT',
  READ = 'READ',
}
