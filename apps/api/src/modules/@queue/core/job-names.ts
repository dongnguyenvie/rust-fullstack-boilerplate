/**
 * The single registry of queue and job names.
 *
 * Both are strings that live in Redis, so a typo is not a compile error — it
 * is a job that silently never gets consumed. Declaring them here once means
 * the producer and the processor cannot drift apart.
 *
 * One queue per domain, many job names within it. Adding a job type is an
 * entry here plus a branch in that domain's processor; it does not need a new
 * queue, a new worker, or new Redis connection settings. `JOB_NAMES` is nested
 * by queue; the processor lives in `@queue/<queue>/<queue>.processor.ts` and the
 * payload union in `job-payloads.ts` (ENG-102).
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
  support: {
    sendEmail: 'support.send-email',
  },
  users: {
    purgeAccount: 'users.purge-account',
    revokeAppleGrant: 'users.revoke-apple-grant',
    buildDataExport: 'users.build-data-export',
  },
  mail: {
    send: 'mail.send',
  },
  notifications: {
    push: 'notifications.push',
    receipts: 'notifications.receipts',
  },
  moderation: {
    photoScreening: 'moderation.photo-screening',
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

type Leaves<T> = T extends string ? T : { [K in keyof T]: Leaves<T[K]> }[keyof T];

/** Every job name: `<queue>.<job>`, the key being the camelCase of `<job>`. */
export type JobName = Leaves<typeof JOB_NAMES>;

/**
 * ENG-102: a custom job id is `<queue>:<job>:<entity>` (BullMQ allows a colon
 * only in exactly that three-part shape). `entity` joins the parts with `-` and
 * is the dedupe key: the same entity never queues the same job twice.
 */
export function jobId(name: JobName, ...entity: (string | number)[]): string {
  const [queue, job] = name.split('.');
  return `${queue}:${job}:${entity.map((part) => String(part).replaceAll(':', '-')).join('-')}`;
}

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];
