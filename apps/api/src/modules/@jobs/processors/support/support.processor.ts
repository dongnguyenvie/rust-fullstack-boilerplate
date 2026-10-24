import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUES, type JobNameOf } from '../../contracts';
import { dispatch, type JobHandlers } from '../job-handler';
import { LaneProcessor } from '../lane-processor';
import { SupportSendEmailHandler } from './support.handlers';

/** Worker of the `support` lane (ENG-485). */
@Processor(QUEUES.support.name)
export class SupportProcessor extends LaneProcessor {
  private readonly handlers: JobHandlers<JobNameOf<typeof QUEUES.support>>;

  constructor(sendEmail: SupportSendEmailHandler) {
    super(QUEUES.support.name);
    this.handlers = { [QUEUES.support.jobs.sendEmail]: sendEmail };
  }

  process(job: Job): Promise<unknown> {
    return dispatch(this.handlers, job);
  }
}
