import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';
import { MatchExpiryService } from '@modules/matches';
import type { ExpireMatchJob } from '../../contracts';
import type { JobHandler } from '../job-handler';

/** `matches.expire`: MAT-62, at `expires_at`. */
@Injectable()
export class MatchExpireHandler implements JobHandler<ExpireMatchJob> {
  constructor(private readonly expiry: MatchExpiryService) {}

  handle(job: Job<ExpireMatchJob>): Promise<unknown> {
    return this.expiry.expire(job.data);
  }
}
