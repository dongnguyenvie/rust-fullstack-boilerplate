/**
 * ENG-102, ENG-476: the `matches` queue (the match expiry at `expires_at`, MAT-62), its job and
 * payload; worker `./matches.processor.ts`.
 */
export const MATCHES_QUEUE = 'matches';

export const MATCHES_JOBS = {
  expire: 'matches.expire',
} as const;

/** MAT-62: delayed job at `expires_at`; the job id carries the time so an extend gets a new job. */
export interface ExpireMatchJob {
  matchId: string;
  /** `expires_at` in ms when the job was scheduled. */
  expiresAt: number;
}

export type MatchesJob = ExpireMatchJob;
