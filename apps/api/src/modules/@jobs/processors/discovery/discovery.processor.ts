import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUES, type JobNameOf } from '../../contracts';
import { dispatch, type JobHandlers } from '../job-handler';
import { LaneProcessor } from '../lane-processor';
import { TopPicksBatchHandler, TopPicksHandler } from './discovery.handlers';

/** Worker of the `discovery` lane (ENG-485): the daily Top Picks fan-out and its batches (DIS-120). */
@Processor(QUEUES.discovery.name)
export class DiscoveryProcessor extends LaneProcessor {
  private readonly handlers: JobHandlers<JobNameOf<typeof QUEUES.discovery>>;

  constructor(topPicks: TopPicksHandler, topPicksBatch: TopPicksBatchHandler) {
    super(QUEUES.discovery.name);
    this.handlers = {
      [QUEUES.discovery.jobs.topPicks]: topPicks,
      [QUEUES.discovery.jobs.topPicksBatch]: topPicksBatch,
    };
  }

  process(job: Job): Promise<unknown> {
    return dispatch(this.handlers, job);
  }
}
