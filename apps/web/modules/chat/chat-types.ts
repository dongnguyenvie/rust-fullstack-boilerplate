import type { ChatConversationFieldsFragment, ChatGifFieldsFragment, ChatMessageFieldsFragment } from '~/graphql/graphql';

export type ChatConversationItem = ChatConversationFieldsFragment;
export type ChatMessageItem = ChatMessageFieldsFragment;
export type ChatGif = ChatGifFieldsFragment;

/** CHA-23: page sizes, mirrored from the API's chats.constants.ts. */
export const CONVERSATIONS_PAGE = 30;
export const MESSAGES_PAGE = 50;
/** CHA-6. */
export const TEXT_MAX = 1000;
/** CHA-19: one `setTyping(true)` per 3 s; the server drops it after 5 s, the client a little later. */
export const TYPING_THROTTLE_MS = 3000;
export const TYPING_SHOW_MS = 6000;
/** CHA-7: what the web uploads — JPEG, longest side ≤ 1600 px. */
export const CHAT_PHOTO_TYPE = 'image/jpeg';
export const CHAT_PHOTO_MAX_SIDE_PX = 1600;
export const CHAT_PHOTO_MAX_BYTES = 10 * 1024 * 1024;
/** CHA-72: GIFs per picker page; CHA-75: search debounce. */
export const GIF_PAGE = 24;
export const GIF_SEARCH_DEBOUNCE_MS = 400;
/** CHA-80, CHA-81, CHA-83: voice note limits. */
export const VOICE_MIN_MS = 1000;
export const VOICE_MAX_MS = 60_000;
export const VOICE_MAX_BYTES = 2 * 1024 * 1024;
export const VOICE_WAVEFORM_SAMPLES = 48;
/** Photo and voice URLs are signed for 5 minutes (CHA-82); older than this, ask for a fresh one first. */
export const SIGNED_URL_FRESH_MS = 4 * 60 * 1000;

/** A finished recording, ready to upload (CHA-81..83). */
export interface VoiceNote {
  blob: Blob;
  /** Base type without `;codecs=…`: `audio/mp4` or `audio/webm`. */
  contentType: string;
  durationMs: number;
  /** Up to 48 integers 0–100. */
  waveform: number[];
}

/**
 * A message as the conversation shows it: a server message, or one of mine
 * still on its way (`pending`) or failed (`failed`, with a retry). Local ones
 * carry the `clientMessageId` they are sent with, so the server copy replaces
 * them however it arrives (mutation result or `messageAdded`).
 */
export interface ChatBubble {
  key: string;
  id: string | null;
  clientMessageId: string;
  mine: boolean;
  kind: ChatMessageItem['kind'];
  text: string | null;
  photoUrl: string | null;
  gif: ChatGif | null;
  /** Signed URL (server) or object URL (mine, on its way). */
  voiceUrl: string | null;
  voiceDurationMs: number | null;
  voiceWaveform: number[];
  /** CHA-91: set once unsent; every content field is null then. */
  unsentAt: string | null;
  /** CHA-90: my own messages only; Unsend is offered while now < it. */
  unsendableUntil: string | null;
  /** CHA-114: the call a `CALL` message logs. */
  call: ChatMessageItem['call'] | null;
  createdAt: string;
  status: ChatMessageItem['status'];
  local: 'pending' | 'failed' | null;
  /** Failure code of a failed local message (`chat.errors.<CODE>`, ENG-96). */
  errorCode: string | null;
}

/** Codes that mean the conversation is gone for this member (CHA-29); handled silently. */
export const CLOSED_CODES = ['NOT_FOUND', 'CONVERSATION_CLOSED'];

/** Message ids are UUIDv7, so string order is send order (the API compares them the same way). */
export function isAfter(a: string, b: string | null | undefined): boolean {
  return !b || a > b;
}

export function mainPhoto(other: ChatConversationItem['other']): string | null {
  return other?.photos[0]?.url ?? null;
}

/** CHA-20: badges read `99+` above 99. */
export function countLabel(count: number): string {
  return count > 99 ? '99+' : String(count);
}

export function newClientMessageId(): string {
  return crypto.randomUUID();
}
