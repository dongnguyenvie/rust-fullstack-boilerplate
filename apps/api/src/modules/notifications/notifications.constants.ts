/** notifications.md "Types". */
export enum NotificationType {
  NEW_MATCH = 'new_match',
  NEW_MESSAGE = 'new_message',
  SUPER_LIKE = 'super_like',
  /** MAT-65: a match without messages ends in a few hours. */
  MATCH_EXPIRING = 'match_expiring',
  /** CHA-116: a video call rings. */
  INCOMING_CALL = 'incoming_call',
  /** CHA-117: a video call went unanswered. */
  MISSED_CALL = 'missed_call',
  /** NTF-27: a moderator or the automatic check decided the member's verification. */
  VERIFICATION_DECIDED = 'verification_decided',
}

export const NOTIFICATION_ERRORS = {
  invalidToken: 'INVALID_PUSH_TOKEN',
} as const;
export type NotificationErrorCode = (typeof NOTIFICATION_ERRORS)[keyof typeof NOTIFICATION_ERRORS];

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

/** One BullMQ job per notification (NTF-1). Everything is re-checked when the job runs. */
export interface PushJob {
  type: NotificationType;
  recipientId: string;
  /** The member the push is about (the other side of the match, the sender, the super liker). */
  actorId: string;
  matchId?: string;
  conversationId?: string;
  /** Text preview for `new_message`; null for a photo. */
  text?: string | null;
  /** `incoming_call` / `missed_call`. */
  callId?: string;
  /** `match_expiring`: the match's `expires_at` in ms when queued; a changed expiry skips the push. */
  expiresAt?: number;
  /** `verification_decided`: the request; the push re-reads its status. */
  verificationRequestId?: string;
}

export interface ReceiptsJob {
  tickets: { id: string; token: string }[];
}
