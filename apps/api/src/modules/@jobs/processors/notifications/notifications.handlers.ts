import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';
import { PushDeliveryService } from '@modules/notifications';
import type { PushJob, ReceiptsJob } from '../../contracts';
import type { JobHandler } from '../job-handler';

/** `notifications.push`: NTF-1, the Expo send. */
@Injectable()
export class PushHandler implements JobHandler<PushJob> {
  constructor(private readonly delivery: PushDeliveryService) {}

  handle(job: Job<PushJob>): Promise<unknown> {
    return this.delivery.deliver(job.data);
  }
}

/** `notifications.receipts`: NTF-10, the receipts check. */
@Injectable()
export class ReceiptsHandler implements JobHandler<ReceiptsJob> {
  constructor(private readonly delivery: PushDeliveryService) {}

  handle(job: Job<ReceiptsJob>): Promise<unknown> {
    return this.delivery.checkReceipts(job.data);
  }
}
