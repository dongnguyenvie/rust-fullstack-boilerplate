import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUES, type JobNameOf } from '../../contracts';
import { dispatch, type JobHandlers } from '../job-handler';
import { LaneProcessor } from '../lane-processor';
import { MetricsBackfillHandler, MetricsDailyHandler } from './metrics.handlers';

/** Worker of the `metrics` lane (ENG-485): the nightly aggregates and the first backfill. */
@Processor(QUEUES.metrics.name)
export class MetricsProcessor extends LaneProcessor {
  private readonly handlers: JobHandlers<JobNameOf<typeof QUEUES.metrics>>;

  constructor(daily: MetricsDailyHandler, backfill: MetricsBackfillHandler) {
    super(QUEUES.metrics.name);
    this.handlers = {
      [QUEUES.metrics.jobs.daily]: daily,
      [QUEUES.metrics.jobs.backfill]: backfill,
    };
  }

  process(job: Job): Promise<unknown> {
    return dispatch(this.handlers, job);
  }
}
