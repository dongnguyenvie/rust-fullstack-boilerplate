import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUES, type JobNameOf } from '../../contracts';
import { dispatch, type JobHandlers } from '../job-handler';
import { LaneProcessor } from '../lane-processor';
import { EndSuspensionHandler, PhotoScreeningHandler } from './moderation.handlers';

/** Worker of the `moderation` lane (ENG-485): photo screening and the end of a suspension. */
@Processor(QUEUES.moderation.name)
export class ModerationProcessor extends LaneProcessor {
  private readonly handlers: JobHandlers<JobNameOf<typeof QUEUES.moderation>>;

  constructor(photoScreening: PhotoScreeningHandler, endSuspension: EndSuspensionHandler) {
    super(QUEUES.moderation.name);
    this.handlers = {
      [QUEUES.moderation.jobs.photoScreening]: photoScreening,
      [QUEUES.moderation.jobs.endSuspension]: endSuspension,
    };
  }

  process(job: Job): Promise<unknown> {
    return dispatch(this.handlers, job);
  }
}
