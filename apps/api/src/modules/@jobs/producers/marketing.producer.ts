import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { jobId, QUEUES, type MarketingJob, type MarketingSendJob } from '../contracts';
import { addUnique } from './enqueue';

const { jobs } = QUEUES.marketing;

/** ENG-484: producer of the `marketing` lane (MKT-11, MKT-12). */
@Injectable()
export class MarketingProducer {
  constructor(@InjectQueue(QUEUES.marketing.name) private readonly queue: Queue<MarketingJob>) {}

  /** The delayed dispatch for `at` (ms). Returns the job id, which the campaign keeps to cancel it. */
  async scheduleDispatch(campaignId: string, at: number, delay: number): Promise<string> {
    const id = jobId(jobs.dispatchCampaign, campaignId, at);
    await addUnique(this.queue, jobs.dispatchCampaign, { campaignId }, { jobId: id, delay });
    return id;
  }

  async cancelDispatch(dispatchJobId: string): Promise<void> {
    await (await this.queue.getJob(dispatchJobId))?.remove();
  }

  /**
   * One send per delivery. A plain bulk add on purpose: a dispatch retry re-adds every delivery
   * still QUEUED, and an id already in Redis is skipped instead of sending twice.
   */
  async enqueueSends(deliveryIds: string[]): Promise<void> {
    await this.queue.addBulk(
      deliveryIds.map((deliveryId) => ({
        name: jobs.send,
        data: { deliveryId } satisfies MarketingSendJob,
        opts: { jobId: jobId(jobs.send, deliveryId) },
      })),
    );
  }
}
