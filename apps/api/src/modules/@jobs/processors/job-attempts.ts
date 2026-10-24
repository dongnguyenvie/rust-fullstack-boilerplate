import type { Job } from 'bullmq';

/** Whether this run is the job's last attempt: a handler that must fail closed (MOD-6, MKT-12) checks it. */
export const isLastAttempt = (job: Job): boolean => job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
