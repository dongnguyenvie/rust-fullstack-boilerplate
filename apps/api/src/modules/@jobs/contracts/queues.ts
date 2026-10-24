export interface QueueDefinition {
  readonly name: string;
  readonly jobs: Readonly<Record<string, string>>;
}

/**
 * ENG-483: every lane and the job names on each. ⛔ A queue name is a Redis key prefix and a job name
 * is what a worker dispatches on: renaming either strands what is already waiting in Redis.
 */
export const QUEUES = {
  /** Transactional mail (`@core/email`). */
  mail: {
    name: 'mail',
    jobs: { send: 'mail.send' },
  },
  /** Account lifecycle: the delayed purge 30 days after deletion (ACC-61), the Apple revoke (ACC-63), the data export (ACC-141). */
  users: {
    name: 'users',
    jobs: {
      purgeAccount: 'users.purge-account',
      revokeAppleGrant: 'users.revoke-apple-grant',
      buildDataExport: 'users.build-data-export',
    },
  },
  /** Support mail. */
  support: {
    name: 'support',
    jobs: { sendEmail: 'support.send-email' },
  },
  /** Photo screening (MOD-3) and the suspension expiry. */
  moderation: {
    name: 'moderation',
    jobs: {
      photoScreening: 'moderation.photo-screening',
      endSuspension: 'moderation.end-suspension',
    },
  },
  /** The match expiry at `expires_at` (MAT-62). */
  matches: {
    name: 'matches',
    jobs: { expire: 'matches.expire' },
  },
  /** Daily Top Picks and its batches (DIS-120). */
  discovery: {
    name: 'discovery',
    jobs: {
      topPicks: 'discovery.top-picks',
      topPicksBatch: 'discovery.top-picks-batch',
    },
  },
  /** Video call ring timeout and time limit (CHA-110, CHA-113). */
  chats: {
    name: 'chats',
    jobs: { callTimeout: 'chats.call-timeout' },
  },
  /** Push delivery through Expo and the receipts check (NTF-1, NTF-10). */
  notifications: {
    name: 'notifications',
    jobs: {
      push: 'notifications.push',
      receipts: 'notifications.receipts',
    },
  },
  /** Campaigns: the delayed dispatch and one send per member (MKT-12). */
  marketing: {
    name: 'marketing',
    jobs: {
      dispatchCampaign: 'marketing.dispatch-campaign',
      send: 'marketing.send',
    },
  },
  /** Nightly admin dashboard aggregates and the first backfill (ADM-41, ADM-42). */
  metrics: {
    name: 'metrics',
    jobs: {
      daily: 'metrics.daily',
      backfill: 'metrics.backfill',
    },
  },
  /** Scheduled clean-up nobody waits on: bounded sweeps and backstops, one job per sweep (ENG-486). */
  housekeeping: {
    name: 'housekeeping',
    jobs: {
      chatsRetention: 'housekeeping.chats-retention',
      filesCleanup: 'housekeeping.files-cleanup',
      matchesExpirySweep: 'housekeeping.matches-expiry-sweep',
      moderationScreeningSweep: 'housekeeping.moderation-screening-sweep',
      moderationRejectedPurge: 'housekeeping.moderation-rejected-purge',
      moderationSuspensionSweep: 'housekeeping.moderation-suspension-sweep',
      moderationClaimSweep: 'housekeeping.moderation-claim-sweep',
      moderationSelfiePurge: 'housekeeping.moderation-selfie-purge',
      notificationsTokenPurge: 'housekeeping.notifications-token-purge',
      profilesSpotifyRefresh: 'housekeeping.profiles-spotify-refresh',
      safetyLikeRatio: 'housekeeping.safety-like-ratio',
      safetySentAnywayPurge: 'housekeeping.safety-sent-anyway-purge',
      subscriptionsExpirySweep: 'housekeeping.subscriptions-expiry-sweep',
      subscriptionsReconcile: 'housekeeping.subscriptions-reconcile',
      subscriptionsReferralsSettle: 'housekeeping.subscriptions-referrals-settle',
      usersPurgeSweep: 'housekeeping.users-purge-sweep',
      usersExportExpiry: 'housekeeping.users-export-expiry',
    },
  },
} as const satisfies Record<string, QueueDefinition>;

export type JobNameOf<Q extends QueueDefinition> = Q['jobs'][keyof Q['jobs']];

export const ALL_QUEUES: readonly string[] = Object.values(QUEUES).map((q) => q.name);
