/**
 * ENG-102, ENG-476: the `metrics` queue (nightly admin dashboard aggregates, ADM-41, ADM-42),
 * its jobs and payload; worker `./metrics.processor.ts`.
 */
export const METRICS_QUEUE = 'metrics';

export const METRICS_JOBS = {
  daily: 'metrics.daily',
  backfill: 'metrics.backfill',
} as const;

export interface MetricsJob {
  /** Backfill only: how many days back from yesterday. */
  days?: number;
}
