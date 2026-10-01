import { registerEnumType } from '@nestjs/graphql';
import { RATE_LIMITS } from '../safety/safety.constants';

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

/** CHA-8: screening state of a chat photo. */
export enum ChatPhotoStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

registerEnumType(MessageKind, { name: 'MessageKind', description: 'Text, photo, GIF, voice message or call log entry (CHA-5)' });
registerEnumType(MessageStatus, { name: 'MessageStatus', description: 'Delivery state of a message for its sender (CHA-11)' });

/** CHA-6, CHA-7, CHA-23; the CHA-30..32 rate limits live with the other hard caps in safety's `RATE_LIMITS`. */
export const CHAT_LIMITS = {
  ...RATE_LIMITS.messages,
  textMax: 1000,
  photoMaxBytes: 10 * 1024 * 1024,
  conversationsPageSize: 30,
  messagesPageSize: 50,
  pageSizeMax: 100,
  /** CHA-19: typing expires without a refresh. */
  typingTtlS: 5,
  /** NTF-2 presence: refreshed every half TTL while the typing subscription is open. */
  viewingTtlS: 60,
  /** Lifetime of a signed chat photo URL. */
  photoUrlTtlS: 5 * 60,
  /** CHA-27: closed conversations are kept this long, then purged. */
  retentionDays: 180,
  /** `📷 Photo` preview and MAT-21 preview length. */
  previewMax: 100,
  /** CHA-50. */
  icebreakers: 3,
  /** CHA-72. */
  gifsPageSize: 24,
  gifsPageSizeMax: 50,
  gifQueryMax: 50,
  gifCacheTtlS: 10 * 60,
  gifSearchesPerMinute: 60,
  /** CHA-80: server tolerance around the 60 s cap. */
  voiceMinMs: 500,
  voiceMaxMs: 61_000,
  /** CHA-81. */
  voiceMaxBytes: 2 * 1024 * 1024,
  /** CHA-83. */
  voiceWaveformSamples: 48,
  /** CHA-84. */
  voicePerHour: 10,
  /** CHA-90: 15 minutes. */
  unsendWindowMs: 15 * 60 * 1000,
  /** CHA-93: unsent content kept for evidence this long, then scrubbed. */
  unsentRetentionDays: 180,
} as const;

/** CHA-7: JPEG, PNG, HEIC. */
export const CHAT_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/heic'];

/** CHA-81: AAC (MP4 container) from mobile and Safari, Opus WebM from other browsers. */
export const CHAT_VOICE_TYPES = ['audio/mp4', 'audio/aac', 'audio/webm'];

/** Error codes from chat.md. */
export const CHAT_ERRORS = {
  notFound: 'NOT_FOUND',
  messageEmpty: 'MESSAGE_EMPTY',
  messageTooLong: 'MESSAGE_TOO_LONG',
  photoUnsupported: 'PHOTO_UNSUPPORTED',
  photoRejected: 'PHOTO_REJECTED',
  rateLimited: 'RATE_LIMITED',
  /** CHA-60: the text looks offensive; resend with `confirmed: true`. */
  confirmRequired: 'CONFIRM_REQUIRED',
  /** CHA-73: unknown GIF id or one the rating filter refuses. */
  gifUnavailable: 'GIF_UNAVAILABLE',
  /** CHA-80..82: wrong type, size, duration or upload. */
  voiceInvalid: 'VOICE_INVALID',
  /** CHA-90: older than 15 minutes. */
  unsendExpired: 'UNSEND_EXPIRED',
  /** CHA-109: both members have not turned video calls on. */
  callsLocked: 'CALLS_LOCKED',
  /** CHA-109: either member is already in a ringing or ongoing call. */
  callBusy: 'CALL_BUSY',
} as const;

export type ChatErrorCode = (typeof CHAT_ERRORS)[keyof typeof CHAT_ERRORS];

/** Domain events, emitted after commit. Notifications (NTF-2) and analytics listen. */
export const CHAT_EVENTS = {
  /** A message became visible to the recipient (text at once, a photo once approved). */
  messageSent: 'message.sent',
  /** CHA-32: the same text went to too many conversations; safety listens. */
  spamSuspected: 'message.spamSuspected',
  /** CHA-8 / MOD-11: a photo message waits for screening; moderation listens and calls `resolvePhoto`. */
  photoPending: 'message.photoPending',
  /** CHA-65: "Send anyway" on a risky text; ids only, never the text. Safety counts them. */
  sentAnyway: 'message.sentAnyway',
} as const;

export interface ChatPhotoPendingEvent {
  messageId: string;
  senderId: string;
  storageKey: string;
  bucket: string;
}

export interface MessageSentEvent {
  messageId: string;
  conversationId: string;
  matchId: string;
  senderId: string;
  recipientId: string;
  kind: MessageKind;
  /** Preview for the push: first 80 characters, or null for a photo, GIF or voice note. */
  text: string | null;
  /** True for the first message of the conversation (analytics `first_message_sent`). */
  first: boolean;
  createdAt: Date;
}

export interface SpamSuspectedEvent {
  userId: string;
  conversationId: string;
}

export interface SentAnywayEvent {
  userId: string;
  conversationId: string;
  messageId: string;
}
