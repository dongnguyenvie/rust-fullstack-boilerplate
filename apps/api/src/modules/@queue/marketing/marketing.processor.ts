import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '@modules/@queue/core';
import { CampaignsService } from '@modules/notifications/marketing/campaigns.service';
import {
  MARKETING_LIMITS,
  type DispatchCampaignJob,
  type MarketingSendJob,
} from '@modules/notifications/marketing/marketing.constants';

/**
 * Worker for the `marketing` queue (MKT-12): the delayed campaign dispatch and one send per member,
 * throttled so a large campaign does not flood the SMTP provider. Retries come from the queue defaults.
 */
@Processor(QUEUE_NAMES.marketing, { limiter: { max: MARKETING_LIMITS.sendsPerSecond, duration: 1000 } })
export class MarketingProcessor extends WorkerHost {
  private readonly logger = new Logger(MarketingProcessor.name);

  constructor(private readonly campaigns: CampaignsService) {
    super();
  }

  async process(job: Job<DispatchCampaignJob | MarketingSendJob>): Promise<unknown> {
    if (job.name === JOB_NAMES.marketing.dispatchCampaign) return this.campaigns.dispatch(job.data as DispatchCampaignJob);
    if (job.name === JOB_NAMES.marketing.send) {
      const lastAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
      return this.campaigns.send(job.data as MarketingSendJob, lastAttempt);
    }

    this.logger.warn(`Unknown marketing job ${job.name}`);
    return null;
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    const label = job ? `${job.name} (${job.id})` : 'before it could be read';
    this.logger.error(`Marketing job ${label} failed: ${error?.message ?? error}`, error?.stack);
  }

  /** An unhandled `error` on the worker would be fatal; a Redis blip must not take the API down. */
  @OnWorkerEvent('error')
  onError(error: Error): void {
    this.logger.error(`Marketing worker error: ${error?.message ?? error}`);
  }
}
