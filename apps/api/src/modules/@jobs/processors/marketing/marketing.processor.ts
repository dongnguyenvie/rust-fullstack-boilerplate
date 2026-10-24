import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { MARKETING_LIMITS } from '@modules/notifications';
import { QUEUES, type JobNameOf } from '../../contracts';
import { dispatch, type JobHandlers } from '../job-handler';
import { LaneProcessor } from '../lane-processor';
import { DispatchCampaignHandler, MarketingSendHandler } from './marketing.handlers';

/**
 * Worker of the `marketing` lane (ENG-485, MKT-12): the delayed campaign dispatch and one send per
 * member, throttled so a large campaign does not flood the SMTP provider.
 */
@Processor(QUEUES.marketing.name, { limiter: { max: MARKETING_LIMITS.sendsPerSecond, duration: 1000 } })
export class MarketingProcessor extends LaneProcessor {
  private readonly handlers: JobHandlers<JobNameOf<typeof QUEUES.marketing>>;

  constructor(dispatchCampaign: DispatchCampaignHandler, send: MarketingSendHandler) {
    super(QUEUES.marketing.name);
    this.handlers = {
      [QUEUES.marketing.jobs.dispatchCampaign]: dispatchCampaign,
      [QUEUES.marketing.jobs.send]: send,
    };
  }

  process(job: Job): Promise<unknown> {
    return dispatch(this.handlers, job);
  }
}
