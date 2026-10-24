import type { NotificationType } from '@repo/core';
import type { EmailTemplateName, EmailTemplates } from '@repo/email';

/**
 * ENG-483: the payload of every job, one union per lane. ⛔ Jobs already in Redis carry these
 * shapes: add optional fields, never rename or retype one. Scheduled jobs that carry no data
 * have no entry.
 */

/** Payload of a `mail.send` job. */
export type MailJob = {
  [K in EmailTemplateName]: { template: K; to: string; props: EmailTemplates[K] };
}[EmailTemplateName];

export interface PurgeAccountJob {
  userId: string;
}

/** ACC-63: what Apple needs to revoke a grant. The token stays encrypted in Redis. */
export interface RevokeAppleGrantJob {
  refreshTokenEnc: string;
  clientId: string;
}

export interface BuildDataExportJob {
  exportId: string;
}

export type UsersJob = PurgeAccountJob | RevokeAppleGrantJob | BuildDataExportJob;

/** Payload of a `support.send-email` job. `props` is validated against the template by the producer. */
export type SupportMailJob = {
  [K in 'support-request-received' | 'support-request-reply']: {
    template: K;
    to: string;
    props: EmailTemplates[K];
  };
}['support-request-received' | 'support-request-reply'];

export type SupportJob = SupportMailJob;

export interface ScreenPhotoJob {
  reviewId: string;
}

export interface EndSuspensionJob {
  userId: string;
  actionId: string;
}

export type ModerationJob = ScreenPhotoJob | EndSuspensionJob;

/** MAT-62: delayed job at `expires_at`; the job id carries the time so an extend gets a new job. */
export interface ExpireMatchJob {
  matchId: string;
  /** `expires_at` in ms when the job was scheduled. */
  expiresAt: number;
}

export type MatchesJob = ExpireMatchJob;

/** Payload of `discovery.top-picks-batch`. The daily `discovery.top-picks` job has none. */
export interface TopPicksJob {
  viewerIds?: string[];
}

export type DiscoveryJob = TopPicksJob;

/** Delayed `chats.call-timeout` job: re-checks the call when it runs. */
export interface CallTimeoutJob {
  callId: string;
  /** `ring`: still ringing after 30 s → MISSED; `limit`: still ongoing after 2 h → ENDED. */
  kind: 'ring' | 'limit';
}

export type ChatsJob = CallTimeoutJob;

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

/** Payload of `marketing.dispatch-campaign`. */
export interface DispatchCampaignJob {
  campaignId: string;
}

/** Payload of `marketing.send`. */
export interface MarketingSendJob {
  deliveryId: string;
}

export type MarketingJob = DispatchCampaignJob | MarketingSendJob;

export interface MetricsJob {
  /** Backfill only: how many days back from yesterday. */
  days?: number;
}
