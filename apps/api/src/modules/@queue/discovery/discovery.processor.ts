import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { type DiscoveryJob, JOB_NAMES, QUEUE_NAMES } from '@queue/core';
import { TopPicksService } from '@modules/discovery/services/top-picks.service';

/** Worker for the `discovery` queue: the daily Top Picks fan-out and its batches (DIS-120). Retries come from the queue defaults. */
@Processor(QUEUE_NAMES.discovery)
export class DiscoveryProcessor extends WorkerHost {
  private readonly logger = new Logger(DiscoveryProcessor.name);

  constructor(private readonly topPicks: TopPicksService) {
    super();
  }

  async process(job: Job<DiscoveryJob>): Promise<unknown> {
    if (job.name === JOB_NAMES.discovery.topPicks) return this.topPicks.runDaily();
    if (job.name === JOB_NAMES.discovery.topPicksBatch)
      return this.topPicks.runBatch(job.data.viewerIds ?? []);

    this.logger.warn(`Unknown discovery job ${job.name}`);
    return null;
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    const label = job ? `${job.name} (${job.id})` : 'before it could be read';
    this.logger.error(`Discovery job ${label} failed: ${error?.message ?? error}`, error?.stack);
  }

  /** An unhandled `error` on the worker would be fatal; a Redis blip must not take the API down. */
  @OnWorkerEvent('error')
  onError(error: Error): void {
    this.logger.error(`Discovery worker error: ${error?.message ?? error}`);
  }
}
