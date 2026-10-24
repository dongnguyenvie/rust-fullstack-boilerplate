import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { jobId, QUEUES, type ModerationJob } from '../contracts';
import { addUnique } from './enqueue';

const { jobs } = QUEUES.moderation;

/** ENG-484: producer of the `moderation` lane (MOD-3, suspensions). */
@Injectable()
export class ModerationProducer {
  constructor(@InjectQueue(QUEUES.moderation.name) private readonly queue: Queue<ModerationJob>) {}

  /** MOD-3: 3 attempts from the queue defaults; a screening already coming is left alone, a failed one is re-added. */
  async enqueueScreening(reviewId: string, priority: number): Promise<void> {
    await addUnique(
      this.queue,
      jobs.photoScreening,
      { reviewId },
      { jobId: jobId(jobs.photoScreening, reviewId), priority },
    );
  }

  async scheduleSuspensionEnd(userId: string, actionId: string, at: Date): Promise<void> {
    await addUnique(
      this.queue,
      jobs.endSuspension,
      { userId, actionId },
      { jobId: jobId(jobs.endSuspension, actionId), delay: Math.max(0, at.getTime() - Date.now()) },
    );
  }
}
