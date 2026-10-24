import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';
import { CallsService } from '@modules/chats';
import type { CallTimeoutJob } from '../../contracts';
import type { JobHandler } from '../job-handler';

/** `chats.call-timeout`: CHA-110, CHA-113; returns whether it changed the call. */
@Injectable()
export class CallTimeoutHandler implements JobHandler<CallTimeoutJob> {
  constructor(private readonly calls: CallsService) {}

  handle(job: Job<CallTimeoutJob>): Promise<unknown> {
    return this.calls.timeout(job.data);
  }
}
