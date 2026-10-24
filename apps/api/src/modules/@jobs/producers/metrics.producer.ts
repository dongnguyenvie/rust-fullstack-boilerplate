import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { jobId, QUEUES, type MetricsJob } from '../contracts';
import { addUnique } from './enqueue';

const { jobs } = QUEUES.metrics;

/** ENG-484: producer of the `metrics` lane (ADM-42). The nightly run is a schedule (ENG-486). */
@Injectable()
export class MetricsProducer {
  constructor(@InjectQueue(QUEUES.metrics.name) private readonly queue: Queue<MetricsJob>) {}

  /** The job id keeps several instances from queueing the backfill twice. */
  async enqueueBackfill(days: number): Promise<void> {
    await addUnique(this.queue, jobs.backfill, { days }, { jobId: jobId(jobs.backfill, 'once') });
  }
}
