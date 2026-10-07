/**
 * ENG-103: shared settings of the `@Cron` sweeps. Every `@Cron` lives in a
 * `*.cron.ts` file, passes `CRON_OPTIONS` (zone pinned, never the process `TZ`)
 * and runs its body under a Redis lock so one instance runs each tick.
 */
export const CRON_TIME_ZONE = 'UTC';

export const CRON_OPTIONS = { timeZone: CRON_TIME_ZONE, waitForCompletion: true } as const;

/**
 * Lock TTL per schedule: shorter than the interval and longer than a run. The
 * lock is not released at the end of the run, so an instance whose clock fires
 * a moment later finds it taken and skips that tick.
 */
export const CRON_LOCK_TTL_S = { minute: 50, hour: 50 * 60, day: 23 * 60 * 60 } as const;

/** `cron:<module>:<job>`. */
export const cronLockKey = (module: string, job: string): string => `cron:${module}:${job}`;
