import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  type EndSuspensionJob,
  MODERATION_JOBS,
  MODERATION_QUEUE,
  type ModerationJob,
  type ScreenPhotoJob,
} from './moderation.jobs';
import { PhotoScreeningService } from '../services/photo-screening.service';
import { SuspensionExpiryService } from '../services/suspension-expiry.service';

/**
 * Worker for the `moderation` queue: the `photo-screening` job (MOD-3, 3
 * attempts from the queue defaults; the last one fails closed, MOD-6) and the
 * end of a suspension.
 */
@Processor(MODERATION_QUEUE)
export class ModerationProcessor extends WorkerHost {
  private readonly logger = new Logger(ModerationProcessor.name);

  constructor(
    private readonly screening: PhotoScreeningService,
    private readonly suspensions: SuspensionExpiryService,
  ) {
    super();
  }

  async process(job: Job<ModerationJob>): Promise<unknown> {
    if (job.name === MODERATION_JOBS.photoScreening) {
      const lastAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
      return this.screening.run((job.data as ScreenPhotoJob).reviewId, lastAttempt);
    }
    if (job.name === MODERATION_JOBS.endSuspension) {
      const data = job.data as EndSuspensionJob;
      return this.suspensions.endSuspension(data.userId, data.actionId);
    }

    this.logger.warn(`Unknown moderation job ${job.name}`);
    return null;
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    const label = job ? `${job.name} (${job.id})` : 'before it could be read';
    this.logger.error(`Moderation job ${label} failed: ${error?.message ?? error}`, error?.stack);
  }

  /** An unhandled `error` on the worker would be fatal; a Redis blip must not take the API down. */
  @OnWorkerEvent('error')
  onError(error: Error): void {
    this.logger.error(`Moderation worker error: ${error?.message ?? error}`);
  }
}
