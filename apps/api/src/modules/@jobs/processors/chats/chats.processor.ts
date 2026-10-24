import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUES, type JobNameOf } from '../../contracts';
import { dispatch, type JobHandlers } from '../job-handler';
import { LaneProcessor } from '../lane-processor';
import { CallTimeoutHandler } from './chats.handlers';

/** Worker of the `chats` lane (ENG-485): the video call ring timeout and time limit. */
@Processor(QUEUES.chats.name)
export class ChatsProcessor extends LaneProcessor {
  private readonly handlers: JobHandlers<JobNameOf<typeof QUEUES.chats>>;

  constructor(callTimeout: CallTimeoutHandler) {
    super(QUEUES.chats.name);
    this.handlers = { [QUEUES.chats.jobs.callTimeout]: callTimeout };
  }

  process(job: Job): Promise<unknown> {
    return dispatch(this.handlers, job);
  }
}
