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
} as const;

export const JOB_NAMES = {
  supportSendEmail: 'support.send-email',
  users: {
    purgeAccount: 'users.purge-account',
    revokeAppleGrant: 'users.revoke-apple-grant',
  },
  mailSend: 'mail.send',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];
