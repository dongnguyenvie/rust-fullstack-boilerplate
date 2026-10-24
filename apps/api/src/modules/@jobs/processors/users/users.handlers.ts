import { Injectable, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { AppleGrantService } from '@modules/auth';
import { AccountPurgeService, DataExportService } from '@modules/users';
import type { BuildDataExportJob, PurgeAccountJob, RevokeAppleGrantJob } from '../../contracts';
import type { JobHandler } from '../job-handler';

/** `users.purge-account`: ACC-61, 30 days after deletion. */
@Injectable()
export class PurgeAccountHandler implements JobHandler<PurgeAccountJob> {
  constructor(private readonly purge: AccountPurgeService) {}

  handle(job: Job<PurgeAccountJob>): Promise<void> {
    return this.purge.run(job.data.userId);
  }
}

/** `users.revoke-apple-grant`: ACC-63. */
@Injectable()
export class RevokeAppleGrantHandler implements JobHandler<RevokeAppleGrantJob> {
  constructor(private readonly appleGrant: AppleGrantService) {}

  handle(job: Job<RevokeAppleGrantJob>): Promise<unknown> {
    return this.appleGrant.revoke(job.data.refreshTokenEnc, job.data.clientId);
  }
}

/** `users.build-data-export`: ACC-141. */
@Injectable()
export class BuildDataExportHandler implements JobHandler<BuildDataExportJob> {
  private readonly logger = new Logger(BuildDataExportHandler.name);

  constructor(private readonly dataExport: DataExportService) {}

  handle(job: Job<BuildDataExportJob>): Promise<unknown> {
    return this.dataExport.build(job.data.exportId);
  }

  /** ACC-144: the last attempt of an export marks it failed so the member can ask again. */
  onFailed(job: Job<BuildDataExportJob>): void {
    if (job.attemptsMade < (job.opts.attempts ?? 1)) return;
    void this.dataExport.markFailed(job.data.exportId).catch((error: Error) => {
      this.logger.warn(`Could not mark export ${job.data.exportId} failed: ${error?.message ?? error}`);
    });
  }
}
