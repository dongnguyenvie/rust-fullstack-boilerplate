import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '@modules/@queue/core';
import type { PushJob, ReceiptsJob } from '@modules/notifications/notifications.constants';
import { PushDeliveryService } from '@modules/notifications/push-delivery.service';

/** Worker for the `notifications` queue: the Expo send (NTF-1) and the receipts check (NTF-10). Retries come from the queue defaults. */
@Processor(QUEUE_NAMES.notifications)
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(private readonly delivery: PushDeliveryService) {
    super();
  }

  async process(job: Job<PushJob | ReceiptsJob>): Promise<unknown> {
    if (job.name === JOB_NAMES.notifications.push) return this.delivery.deliver(job.data as PushJob);
    if (job.name === JOB_NAMES.notifications.receipts) return this.delivery.checkReceipts(job.data as ReceiptsJob);

    this.logger.warn(`Unknown notifications job ${job.name}`);
    return null;
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    const label = job ? `${job.name} (${job.id})` : 'before it could be read';
    this.logger.error(`Notifications job ${label} failed: ${error?.message ?? error}`, error?.stack);
  }

  /** An unhandled `error` on the worker would be fatal; a Redis blip must not take the API down. */
  @OnWorkerEvent('error')
  onError(error: Error): void {
    this.logger.error(`Notifications worker error: ${error?.message ?? error}`);
  }
}
