import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';
import { CampaignDeliveryService, CampaignDispatchService } from '@modules/notifications';
import type { DispatchCampaignJob, MarketingSendJob } from '../../contracts';
import { isLastAttempt } from '../job-attempts';
import type { JobHandler } from '../job-handler';

/** `marketing.dispatch-campaign`: MKT-12, one delivery per eligible member, then one send each. */
@Injectable()
export class DispatchCampaignHandler implements JobHandler<DispatchCampaignJob> {
  constructor(private readonly dispatcher: CampaignDispatchService) {}

  handle(job: Job<DispatchCampaignJob>): Promise<void> {
    return this.dispatcher.dispatch(job.data);
  }
}

/** `marketing.send`: MKT-12, one member's mail; the last attempt marks the delivery failed. */
@Injectable()
export class MarketingSendHandler implements JobHandler<MarketingSendJob> {
  constructor(private readonly delivery: CampaignDeliveryService) {}

  handle(job: Job<MarketingSendJob>): Promise<unknown> {
    return this.delivery.send(job.data, isLastAttempt(job));
  }
}
