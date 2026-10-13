import { registerEnumType } from '@nestjs/graphql';
import { MESSAGE_LIMITS } from '@repo/core';
import { RATE_LIMITS } from '@modules/safety/safety.constants';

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

registerEnumType(MessageKind, { name: 'MessageKind', description: 'Text, photo, GIF, voice message or call log entry (CHA-5)' });
registerEnumType(MessageStatus, { name: 'MessageStatus', description: 'Delivery state of a message for its sender (CHA-11)' });

/** CHA-6, CHA-7, CHA-23; the CHA-30..32 rate limits live with the other hard caps in safety's `RATE_LIMITS`. */
export const CHAT_LIMITS = {
  ...RATE_LIMITS.messages,
  textMax: MESSAGE_LIMITS.textMax,
  photoMaxBytes: MESSAGE_LIMITS.photoMaxBytes,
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
  /** CHA-80: server tolerance around the apps' 1–60 s. */
  voiceMinMs: MESSAGE_LIMITS.voiceMinMs - 500,
  voiceMaxMs: MESSAGE_LIMITS.voiceMaxMs + 1000,
  voiceMaxBytes: MESSAGE_LIMITS.voiceMaxBytes,
  voiceWaveformSamples: MESSAGE_LIMITS.voiceWaveformSamples,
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

