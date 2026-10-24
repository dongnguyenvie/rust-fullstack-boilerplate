import { Processor } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUES, type BuildDataExportJob, type JobNameOf } from '../../contracts';
import { dispatch, type JobHandlers } from '../job-handler';
import { LaneProcessor } from '../lane-processor';
import { BuildDataExportHandler, PurgeAccountHandler, RevokeAppleGrantHandler } from './users.handlers';

/** Worker of the `users` lane (ENG-485): the account purge, the Apple revoke and the data export. */
@Processor(QUEUES.users.name)
export class UsersProcessor extends LaneProcessor {
  private readonly handlers: JobHandlers<JobNameOf<typeof QUEUES.users>>;

  constructor(
    purgeAccount: PurgeAccountHandler,
    revokeAppleGrant: RevokeAppleGrantHandler,
    private readonly buildDataExport: BuildDataExportHandler,
  ) {
    super(QUEUES.users.name);
    this.handlers = {
      [QUEUES.users.jobs.purgeAccount]: purgeAccount,
      [QUEUES.users.jobs.revokeAppleGrant]: revokeAppleGrant,
      [QUEUES.users.jobs.buildDataExport]: buildDataExport,
    };
  }

  process(job: Job): Promise<unknown> {
    return dispatch(this.handlers, job);
  }

  protected afterFailed(job: Job): void {
    if (job.name === QUEUES.users.jobs.buildDataExport)
      this.buildDataExport.onFailed(job as Job<BuildDataExportJob>);
  }
}
