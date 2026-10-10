import { MessageKind } from './chats.constants';
import type { RecipientPayload } from '@core/graphql/pubsub.service';
import { CallEventType } from './calls.constants';
import type { Message } from '@core/prisma/generated';
import type { ConversationReadReceipt } from './dtos/chat.dto';

/** Domain events, emitted after commit. Notifications (NTF-2) and analytics listen. */
export const CHAT_EVENTS = {
  /** A message became visible to the recipient (text at once, a photo once approved). */
  messageSent: 'chats.messageSent',
  /** CHA-32: the same text went to too many conversations; safety listens. */
  spamSuspected: 'chats.spamSuspected',
  /** CHA-8 / MOD-11: a photo message waits for screening; moderation listens and calls `resolvePhoto`. */
  photoPending: 'chats.photoPending',
  /** CHA-65: "Send anyway" on a risky text; ids only, never the text. Safety counts them. */
  sentAnyway: 'chats.sentAnyway',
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

/** Domain events, emitted after commit; notifications listens (CHA-116, CHA-117). */
export const CALL_EVENTS = {
  ringing: 'chats.callRinging',
  missed: 'chats.callMissed',
} as const;

export interface CallRingingEvent {
  callId: string;
  conversationId: string;
  callerId: string;
  calleeId: string;
}

export type CallMissedEvent = CallRingingEvent;

export const CALL_TOPICS = {
  events: 'chats:callChanged',
} as const;

export interface CallEventPayload extends RecipientPayload {
  type: CallEventType;
  conversationId: string;
  callId: string | null;
}

/** GraphQL subscription topics on the Redis pub/sub (CHA-13, CHA-14). */
export const CHAT_TOPICS = {
  messageAdded: 'chats:messageAdded',
  /** CHA-92. */
  messageUnsent: 'chats:messageUnsent',
  typing: 'chats:typing',
  read: 'chats:read',
} as const;

export interface TypingPayload {
  conversationId: string;
  userId: string;
  isTyping: boolean;
}

export interface MessageAddedPayload extends RecipientPayload {
  conversationId: string;
  /** The stored row; dates arrive as ISO strings after the Redis round trip. */
  message: Message;
}

export interface TypingEventPayload extends RecipientPayload, TypingPayload {}

export interface ReadPayload extends RecipientPayload {
  conversationId: string;
  receipt: ConversationReadReceipt;
}
