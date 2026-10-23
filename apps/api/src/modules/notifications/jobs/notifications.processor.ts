import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  NOTIFICATIONS_JOBS,
  NOTIFICATIONS_QUEUE,
  type NotificationsJob,
  type PushJob,
  type ReceiptsJob,
} from './notifications.jobs';
import { PushDeliveryService } from '../services/push-delivery.service';

/** Worker for the `notifications` queue: the Expo send (NTF-1) and the receipts check (NTF-10). Retries come from the queue defaults. */
@Processor(NOTIFICATIONS_QUEUE)
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(private readonly delivery: PushDeliveryService) {
    super();
  }

  async process(job: Job<NotificationsJob>): Promise<unknown> {
    if (job.name === NOTIFICATIONS_JOBS.push) return this.delivery.deliver(job.data as PushJob);
    if (job.name === NOTIFICATIONS_JOBS.receipts) return this.delivery.checkReceipts(job.data as ReceiptsJob);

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
