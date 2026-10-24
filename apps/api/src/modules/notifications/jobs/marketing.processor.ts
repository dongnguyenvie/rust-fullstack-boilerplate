import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  type DispatchCampaignJob,
  MARKETING_JOBS,
  MARKETING_QUEUE,
  type MarketingJob,
  type MarketingSendJob,
} from './marketing.jobs';
import { CampaignDeliveryService } from '../marketing/campaign-delivery.service';
import { CampaignDispatchService } from '../marketing/campaign-dispatch.service';
import { MARKETING_LIMITS } from '../marketing/marketing.constants';

/**
 * Worker for the `marketing` queue (MKT-12): the delayed campaign dispatch and one send per member,
 * throttled so a large campaign does not flood the SMTP provider. Retries come from the queue defaults.
 */
@Processor(MARKETING_QUEUE, { limiter: { max: MARKETING_LIMITS.sendsPerSecond, duration: 1000 } })
export class MarketingProcessor extends WorkerHost {
  private readonly logger = new Logger(MarketingProcessor.name);

  constructor(
    private readonly dispatcher: CampaignDispatchService,
    private readonly delivery: CampaignDeliveryService,
  ) {
    super();
  }

  async process(job: Job<MarketingJob>): Promise<unknown> {
    if (job.name === MARKETING_JOBS.dispatchCampaign)
      return this.dispatcher.dispatch(job.data as DispatchCampaignJob);
    if (job.name === MARKETING_JOBS.send) {
      const lastAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
      return this.delivery.send(job.data as MarketingSendJob, lastAttempt);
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
