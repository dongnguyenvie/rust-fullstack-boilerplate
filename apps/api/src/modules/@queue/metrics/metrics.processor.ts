import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '@modules/@queue/core';
import type { MetricsJob } from '@modules/admin/admin-metrics.constants';
import { AdminMetricsAggregationService } from '@modules/admin/admin-metrics-aggregation.service';

/** Worker for the `metrics` queue: the nightly aggregates (ADM-41) and the first backfill (ADM-42). */
@Processor(QUEUE_NAMES.metrics)
export class MetricsProcessor extends WorkerHost {
  private readonly logger = new Logger(MetricsProcessor.name);

  constructor(private readonly aggregation: AdminMetricsAggregationService) {
    super();
  }

  async process(job: Job<MetricsJob>): Promise<unknown> {
    if (job.name === JOB_NAMES.metrics.daily) return this.aggregation.runDaily();
    if (job.name === JOB_NAMES.metrics.backfill) return this.aggregation.backfill(job.data.days ?? 1);

    this.logger.warn(`Unknown metrics job ${job.name}`);
    return null;
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    const label = job ? `${job.name} (${job.id})` : 'before it could be read';
    this.logger.error(`Metrics job ${label} failed: ${error?.message ?? error}`, error?.stack);
  }

  /** An unhandled `error` on the worker would be fatal; a Redis blip must not take the API down. */
  @OnWorkerEvent('error')
  onError(error: Error): void {
    this.logger.error(`Metrics worker error: ${error?.message ?? error}`);
  }
}
