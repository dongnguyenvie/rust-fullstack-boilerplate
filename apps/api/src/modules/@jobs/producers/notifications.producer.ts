import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { jobId, QUEUES, type NotificationsJob, type PushJob, type ReceiptsJob } from '../contracts';
import { addUnique } from './enqueue';

const { jobs } = QUEUES.notifications;

/** ENG-484: producer of the `notifications` lane (NTF-1, NTF-10). */
@Injectable()
export class NotificationsProducer {
  constructor(@InjectQueue(QUEUES.notifications.name) private readonly queue: Queue<NotificationsJob>) {}

  /** `key` is the dedupe key: the same push is never queued twice while one is coming. */
  async enqueuePush(push: PushJob, key: string, delay?: number): Promise<void> {
    await addUnique(this.queue, jobs.push, push, { jobId: jobId(jobs.push, key), ...(delay && { delay }) });
  }

  async scheduleReceipts(receipts: ReceiptsJob, delay: number): Promise<void> {
    await this.queue.add(jobs.receipts, receipts, { delay });
  }
}
