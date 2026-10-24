import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUES, type JobNameOf } from '../../contracts';
import { dispatch, type JobHandlers } from '../job-handler';
import { LaneProcessor } from '../lane-processor';
import { MailSendHandler } from './mail.handlers';

/** Worker of the `mail` lane (ENG-485). */
@Processor(QUEUES.mail.name)
export class MailProcessor extends LaneProcessor {
  private readonly handlers: JobHandlers<JobNameOf<typeof QUEUES.mail>>;

  constructor(send: MailSendHandler) {
    super(QUEUES.mail.name);
    this.handlers = { [QUEUES.mail.jobs.send]: send };
  }

  process(job: Job): Promise<unknown> {
    return dispatch(this.handlers, job);
  }
}
