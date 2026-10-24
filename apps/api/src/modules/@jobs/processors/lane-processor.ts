import { OnWorkerEvent, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';

/**
 * ENG-485: base of every `<Lane>Processor`: the worker-event logging they all share. A lane routes
 * `process` through `dispatch()`; retries come from the queue defaults unless the producer set its own.
 */
export abstract class LaneProcessor extends WorkerHost {
  protected readonly logger: Logger;

  protected constructor(private readonly lane: string) {
    super();
    this.logger = new Logger(new.target.name);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    const label = job ? `${job.name} (${job.id})` : 'before it could be read';
    this.logger.error(`Job ${label} on ${this.lane} failed: ${error?.message ?? error}`, error?.stack);
    if (job) this.afterFailed(job);
  }

  /** An unhandled `error` on the worker would be fatal; a Redis blip must not take the API down. */
  @OnWorkerEvent('error')
  onError(error: Error): void {
    this.logger.error(`Worker error on ${this.lane}: ${error?.message ?? error}`);
  }

  /** A lane that must react to a failed attempt (ACC-144) overrides this; it must not throw. */
  protected afterFailed(_job: Job): void {}
}
