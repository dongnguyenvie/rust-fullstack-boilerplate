import { PRODUCT_TIME_ZONE, TOP_PICKS } from '@repo/core';
import { QUEUES } from './queues';

export interface JobSchedule {
  queue: string;
  /** BullMQ keys the scheduler by this id, so registering it again is a no-op. ⛔ Never rename a shipped id. */
  schedulerId: string;
  job: string;
  /** Cron pattern, evaluated in `tz` (default CRON_TIME_ZONE). */
  pattern: string;
  /** Only the two schedulers that predate ENG-486 run in the product zone; everything new stays in UTC. */
  tz?: string;
  data?: Record<string, unknown>;
}

export const CRON_TIME_ZONE = 'UTC';

const H = QUEUES.housekeeping;

/** One housekeeping sweep: scheduler id `housekeeping-<module>-<sweep>`, same as the job after the dot. */
const sweep = (job: (typeof H.jobs)[keyof typeof H.jobs], pattern: string): JobSchedule => ({
  queue: H.name,
  schedulerId: job.replace('.', '-'),
  job,
  pattern,
});

/**
 * ENG-486: every recurring job, upserted at boot by `JobSchedulesService`; a scheduler whose id
 * is no longer listed is removed. A sweep does a bounded batch, or finds ids and enqueues one job
 * per id; it never loops over unbounded work inline (that would hold its lane).
 */
export const SCHEDULES: readonly JobSchedule[] = [
  {
    // DIS-120: 04:00 in the product zone.
    queue: QUEUES.discovery.name,
    schedulerId: 'discovery-top-picks-daily',
    job: QUEUES.discovery.jobs.topPicks,
    pattern: `0 ${TOP_PICKS.refreshHour} * * *`,
    tz: TOP_PICKS.timeZone,
    data: {},
  },
  {
    // ADM-41: 00:30 business time (ADM-40). Six-field cron (seconds first).
    queue: QUEUES.metrics.name,
    schedulerId: 'metrics-daily',
    job: QUEUES.metrics.jobs.daily,
    pattern: '0 30 0 * * *',
    tz: PRODUCT_TIME_ZONE,
    data: {},
  },
  // CHA-27, CHA-93: closed conversations past 180 days and old unsent content.
  sweep(H.jobs.chatsRetention, '0 03 * * *'),
  // Orphan uploads.
  sweep(H.jobs.filesCleanup, '0 0-23/1 * * *'),
  // MAT-62: backstop for expiry jobs that were lost.
  sweep(H.jobs.matchesExpirySweep, '0 0-23/1 * * *'),
  // MOD-3: re-adds lost screenings and screens pending photos with no review row.
  sweep(H.jobs.moderationScreeningSweep, '*/1 * * * *'),
  // 30 days after a rejection the held copy is deleted.
  sweep(H.jobs.moderationRejectedPurge, '0 03 * * *'),
  // Backstop for lost suspension expiry jobs.
  sweep(H.jobs.moderationSuspensionSweep, '0 0-23/1 * * *'),
  // Expired claims are already free; this only keeps the table small.
  sweep(H.jobs.moderationClaimSweep, '0 0-23/1 * * *'),
  // MOD-67: selfies 30 days after the decision and stale started requests, daily at 03:30.
  sweep(H.jobs.moderationSelfiePurge, '0 30 3 * * *'),
  // NTF-10: tokens not seen for 90 days.
  sweep(H.jobs.notificationsTokenPurge, '0 04 * * *'),
  // PRO-163: top artists of accounts not refreshed for 7 days.
  sweep(H.jobs.profilesSpotifyRefresh, '0 04 * * *'),
  // SAF-26: nightly pass over everyone who swiped in the last 24 h.
  sweep(H.jobs.safetyLikeRatio, '0 04 * * *'),
  // CHA-65: "Send anyway" rows are kept 90 days.
  sweep(H.jobs.safetySentAnywayPurge, '0 04 * * *'),
  // SUB-15: entitlements past their end, every 15 minutes.
  sweep(H.jobs.subscriptionsExpirySweep, '0 */15 * * * *'),
  // SUB-14: every active subscription re-read from the stores, every 6 hours.
  sweep(H.jobs.subscriptionsReconcile, '0 0-23/6 * * *'),
  // SUB-33: invites whose invitee stayed active long enough, hourly at :05.
  sweep(H.jobs.subscriptionsReferralsSettle, '0 5 * * * *'),
  // ACC-108: safety net for purge jobs lost from Redis.
  sweep(H.jobs.usersPurgeSweep, '0 0-23/1 * * *'),
  // ACC-144: export files past their 7 days.
  sweep(H.jobs.usersExportExpiry, '0 0-23/1 * * *'),
];
