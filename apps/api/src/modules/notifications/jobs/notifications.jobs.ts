import type { NotificationType } from '../notifications.constants';

/**
 * ENG-102, ENG-476: the `notifications` queue (push delivery through Expo and the receipts
 * check, NTF-1, NTF-10), its jobs and payloads; worker `./notifications.processor.ts`.
 */
export const NOTIFICATIONS_QUEUE = 'notifications';

export const NOTIFICATIONS_JOBS = {
  push: 'notifications.push',
  receipts: 'notifications.receipts',
} as const;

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

export type NotificationsJob = PushJob | ReceiptsJob;
