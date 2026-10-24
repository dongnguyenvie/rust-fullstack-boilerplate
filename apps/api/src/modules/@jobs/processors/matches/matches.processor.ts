import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUES, type JobNameOf } from '../../contracts';
import { dispatch, type JobHandlers } from '../job-handler';
import { LaneProcessor } from '../lane-processor';
import { MatchExpireHandler } from './matches.handlers';

/** Worker of the `matches` lane (ENG-485): the expiry at `expires_at` (MAT-62). */
@Processor(QUEUES.matches.name)
export class MatchesProcessor extends LaneProcessor {
  private readonly handlers: JobHandlers<JobNameOf<typeof QUEUES.matches>>;

  constructor(expire: MatchExpireHandler) {
    super(QUEUES.matches.name);
    this.handlers = { [QUEUES.matches.jobs.expire]: expire };
  }

  process(job: Job): Promise<unknown> {
    return dispatch(this.handlers, job);
  }
}
