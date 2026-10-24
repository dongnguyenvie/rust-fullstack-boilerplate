/** notifications.md "Types"; lives in `@repo/core` so job payloads can name it (ENG-104, ENG-483). */
export { NotificationType } from '@repo/core';

export const NOTIFICATION_LIMITS = {
  /** NTF-3: message pushes in one conversation inside this window collapse into one. */
  messageCollapseWindowS: 60,
  /** NTF-4: super like pushes per receiver per day. */
  superLikePerDay: 10,
  /** NTF-4: one super like push per sender-receiver pair, remembered this long. */
  superLikePairTtlS: 365 * 24 * 60 * 60,
  /** NTF-10: tokens not seen for this long are purged. */
  tokenStaleDays: 90,
  /** Expo receipts are ready after about 15 minutes; checked once. */
  receiptsDelayMs: 15 * 60 * 1000,
  /** Text preview length is set by chats (`MessageSentEvent.text`); this is the safety cap. */
  previewMax: 80,
  /** CHA-116: an incoming call push is useless once the ring is over. */
  incomingCallTtlS: 30,
} as const;

export const ANDROID_CHANNELS = {
  matches: 'matches',
  messages: 'messages',
  /** CHA-116: max importance, created by the app. */
  calls: 'calls',
} as const;

const SCHEME = 'heartflint://';

/** NTF-16 / NTF-18: the app target of a push. */
export const deepLink = {
  match: (matchId: string) => `${SCHEME}matches/${matchId}`,
  chat: (conversationId: string) => `${SCHEME}chats/${conversationId}`,
  call: (callId: string) => `${SCHEME}calls/${callId}`,
  discover: () => `${SCHEME}discover`,
  verification: () => `${SCHEME}verification`,
};

export const notificationKeys = {
  messageBurst: (recipientId: string, conversationId: string) => `ntf:msg:${recipientId}:${conversationId}`,
  superLikePair: (senderId: string, receiverId: string) => `ntf:sl:pair:${senderId}:${receiverId}`,
  superLikeDay: (receiverId: string, day: string) => `ntf:sl:day:${receiverId}:${day}`,
};
