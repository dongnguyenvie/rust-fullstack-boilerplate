import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';
import { AdminMetricsAggregationService } from '@modules/admin';
import type { MetricsJob } from '../../contracts';
import type { JobHandler } from '../job-handler';

/** `metrics.daily`: ADM-41, the nightly aggregates (scheduled). */
@Injectable()
export class MetricsDailyHandler implements JobHandler {
  constructor(private readonly aggregation: AdminMetricsAggregationService) {}

  handle(): Promise<unknown> {
    return this.aggregation.runDaily();
  }
}

/** `metrics.backfill`: ADM-42, the first backfill of an empty table. */
@Injectable()
export class MetricsBackfillHandler implements JobHandler<MetricsJob> {
  constructor(private readonly aggregation: AdminMetricsAggregationService) {}

  handle(job: Job<MetricsJob>): Promise<unknown> {
    return this.aggregation.backfill(job.data.days ?? 1);
  }
}
