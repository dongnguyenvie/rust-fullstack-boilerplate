/**
 * The single registry of queue and job names.
 *
 * Both are strings that live in Redis, so a typo is not a compile error — it
 * is a job that silently never gets consumed. Declaring them here once means
 * the producer and the processor cannot drift apart.
 *
 * One queue per domain, many job names within it. Adding a job type is an
 * entry here plus a branch in that domain's processor; it does not need a new
 * queue, a new worker, or new Redis connection settings. Domain queues
 * (notifications, moderation, …) are added by their own tickets.
 */
export const QUEUE_NAMES = {
  support: 'support',
  /** Account lifecycle: the delayed purge 30 days after deletion (ACC-61). */
  users: 'users',
  mail: 'mail',
  /** Push delivery through Expo and the receipts check (NTF-1, NTF-10). */
  notifications: 'notifications',
  /** Photo screening (MOD-3) and the suspension expiry (moderation.md Actions). */
  moderation: 'moderation',
  /** Nightly admin dashboard aggregates (admin.md ADM-41, ADM-42). */
  metrics: 'metrics',
  /** Marketing campaigns: the delayed dispatch and one send per member (MKT-12). */
  marketing: 'marketing',
  /** The match expiry at `expires_at` (matching.md MAT-62). */
  matches: 'matches',
  /** Daily Top Picks (discovery.md DIS-120). */
  discovery: 'discovery',
  /** Video call ring timeout and time limit (chat.md CHA-110, CHA-113). */
  chats: 'chats',
} as const;

export const JOB_NAMES = {
  supportSendEmail: 'support.send-email',
  users: {
    purgeAccount: 'users.purge-account',
    revokeAppleGrant: 'users.revoke-apple-grant',
    buildDataExport: 'users.build-data-export',
  },
  mailSend: 'mail.send',
  notifications: {
    push: 'notifications.push',
    receipts: 'notifications.receipts',
  },
  moderation: {
    screenPhoto: 'moderation.photo-screening',
    endSuspension: 'moderation.end-suspension',
  },
  metrics: {
    daily: 'metrics.daily',
    backfill: 'metrics.backfill',
  },
  marketing: {
    dispatchCampaign: 'marketing.dispatch-campaign',
    send: 'marketing.send',
  },
  matches: {
    expire: 'matches.expire',
  },
  discovery: {
    topPicks: 'discovery.top-picks',
    topPicksBatch: 'discovery.top-picks-batch',
  },
  chats: {
    callTimeout: 'chats.call-timeout',
  },
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];
