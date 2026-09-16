import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { JOB_NAMES, QUEUE_NAMES } from '@modules/@queue/core';
import { AppleGrantService } from '@modules/auth/services/apple-grant.service';
import type { PurgeAccountJob, RevokeAppleGrantJob } from '../services/account-deletion.service';
import { AccountPurgeJob } from './account-purge.job';

/** Worker for the `users` queue: the delayed account purge (ACC-61) and the Apple grant revoke (ACC-63). */
@Processor(QUEUE_NAMES.users)
export class UsersProcessor extends WorkerHost {
  private readonly logger = new Logger(UsersProcessor.name);

  constructor(
    private readonly purge: AccountPurgeJob,
    private readonly appleGrant: AppleGrantService,
  ) {
    super();
  }

  async process(job: Job<PurgeAccountJob | RevokeAppleGrantJob>): Promise<unknown> {
    if (job.name === JOB_NAMES.users.purgeAccount) return this.purge.run((job.data as PurgeAccountJob).userId);
    if (job.name === JOB_NAMES.users.revokeAppleGrant) {
      const data = job.data as RevokeAppleGrantJob;
      return this.appleGrant.revoke(data.refreshTokenEnc, data.clientId);
    }

    this.logger.warn(`Unknown users job ${job.name}`);
    return null;
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    const label = job ? `${job.name} (${job.id})` : 'before it could be read';
    this.logger.error(`Users job ${label} failed: ${error?.message ?? error}`);
  }

  /** An unhandled `error` on the worker would be fatal; a Redis blip must not take the API down. */
  @OnWorkerEvent('error')
  onError(error: Error): void {
    this.logger.error(`Users worker error: ${error?.message ?? error}`);
  }
}
