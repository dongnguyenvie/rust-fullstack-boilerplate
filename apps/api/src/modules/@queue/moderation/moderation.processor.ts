import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '@modules/@queue/core';
import type { EndSuspensionJob, ScreenPhotoJob } from '@modules/moderation/moderation.constants';
import { ModerationActionsService } from '@modules/moderation/services/moderation-actions.service';
import { PhotoScreeningService } from '@modules/moderation/services/photo-screening.service';

/**
 * Worker for the `moderation` queue: the `photo-screening` job (MOD-3, 3
 * attempts from the queue defaults; the last one fails closed, MOD-6) and the
 * end of a suspension.
 */
@Processor(QUEUE_NAMES.moderation)
export class ModerationProcessor extends WorkerHost {
  private readonly logger = new Logger(ModerationProcessor.name);

  constructor(
    private readonly screening: PhotoScreeningService,
    private readonly actions: ModerationActionsService,
  ) {
    super();
  }

  async process(job: Job<ScreenPhotoJob | EndSuspensionJob>): Promise<unknown> {
    if (job.name === JOB_NAMES.moderation.screenPhoto) {
      const lastAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
      return this.screening.run((job.data as ScreenPhotoJob).reviewId, lastAttempt);
    }
    if (job.name === JOB_NAMES.moderation.endSuspension) {
      const data = job.data as EndSuspensionJob;
      return this.actions.endSuspension(data.userId, data.actionId);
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
