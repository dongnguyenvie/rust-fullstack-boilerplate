/**
 * ENG-102, ENG-476: the `discovery` queue (daily Top Picks, DIS-120), its jobs and payload;
 * worker `./discovery.processor.ts`.
 */
export const DISCOVERY_QUEUE = 'discovery';

export const DISCOVERY_JOBS = {
  topPicks: 'discovery.top-picks',
  topPicksBatch: 'discovery.top-picks-batch',
} as const;

/** Payload of `discovery.top-picks-batch`. The daily `discovery.top-picks` job has none. */
export interface TopPicksJob {
  viewerIds?: string[];
}

export type DiscoveryJob = TopPicksJob;
