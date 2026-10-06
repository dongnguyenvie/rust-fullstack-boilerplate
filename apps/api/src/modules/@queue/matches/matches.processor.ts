import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '@modules/@queue/core';
import { MatchExpiryService } from '@modules/matches/match-expiry.service';
import type { ExpireMatchJob } from '@modules/matches/matches.constants';

/** Worker for the `matches` queue: the expiry at `expires_at` (MAT-62). Retries come from the queue defaults. */
@Processor(QUEUE_NAMES.matches)
export class MatchesProcessor extends WorkerHost {
  private readonly logger = new Logger(MatchesProcessor.name);

  constructor(private readonly expiry: MatchExpiryService) {
    super();
  }

  async process(job: Job<ExpireMatchJob>): Promise<unknown> {
    if (job.name === JOB_NAMES.matches.expire) return this.expiry.expire(job.data);

    this.logger.warn(`Unknown matches job ${job.name}`);
    return null;
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    const label = job ? `${job.name} (${job.id})` : 'before it could be read';
    this.logger.error(`Matches job ${label} failed: ${error?.message ?? error}`, error?.stack);
  }

  /** An unhandled `error` on the worker would be fatal; a Redis blip must not take the API down. */
  @OnWorkerEvent('error')
  onError(error: Error): void {
    this.logger.error(`Matches worker error: ${error?.message ?? error}`);
  }
}
