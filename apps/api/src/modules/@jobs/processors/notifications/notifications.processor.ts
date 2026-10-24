import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUES, type JobNameOf } from '../../contracts';
import { dispatch, type JobHandlers } from '../job-handler';
import { LaneProcessor } from '../lane-processor';
import { PushHandler, ReceiptsHandler } from './notifications.handlers';

/** Worker of the `notifications` lane (ENG-485): the Expo send and the receipts check. */
@Processor(QUEUES.notifications.name)
export class NotificationsProcessor extends LaneProcessor {
  private readonly handlers: JobHandlers<JobNameOf<typeof QUEUES.notifications>>;

  constructor(push: PushHandler, receipts: ReceiptsHandler) {
    super(QUEUES.notifications.name);
    this.handlers = {
      [QUEUES.notifications.jobs.push]: push,
      [QUEUES.notifications.jobs.receipts]: receipts,
    };
  }

  process(job: Job): Promise<unknown> {
    return dispatch(this.handlers, job);
  }
}
