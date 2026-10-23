import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { CHATS_JOBS, CHATS_QUEUE, type ChatsJob } from './chats.jobs';
import { CallsService } from '../services/calls.service';

/** Worker for the `chats` queue: the video call ring timeout and time limit (CHA-110, CHA-113). */
@Processor(CHATS_QUEUE)
export class ChatsProcessor extends WorkerHost {
  private readonly logger = new Logger(ChatsProcessor.name);

  constructor(private readonly calls: CallsService) {
    super();
  }

  async process(job: Job<ChatsJob>): Promise<unknown> {
    if (job.name === CHATS_JOBS.callTimeout) return this.calls.timeout(job.data);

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
