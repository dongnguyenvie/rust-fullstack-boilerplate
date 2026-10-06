import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '@modules/@queue/core';
import type { CallTimeoutJob } from '@modules/chats/calls.constants';
import { CallsService } from '@modules/chats/services/calls.service';

/** Worker for the `chats` queue: the video call ring timeout and time limit (CHA-110, CHA-113). */
@Processor(QUEUE_NAMES.chats)
export class ChatsProcessor extends WorkerHost {
  private readonly logger = new Logger(ChatsProcessor.name);

  constructor(private readonly calls: CallsService) {
    super();
  }

  async process(job: Job<CallTimeoutJob>): Promise<unknown> {
    if (job.name === JOB_NAMES.chats.callTimeout) return this.calls.timeout(job.data);

    this.logger.warn(`Unknown chats job ${job.name}`);
    return null;
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    const label = job ? `${job.name} (${job.id})` : 'before it could be read';
    this.logger.error(`Chats job ${label} failed: ${error?.message ?? error}`, error?.stack);
  }

  /** An unhandled `error` on the worker would be fatal; a Redis blip must not take the API down. */
  @OnWorkerEvent('error')
  onError(error: Error): void {
    this.logger.error(`Chats worker error: ${error?.message ?? error}`);
  }
}
