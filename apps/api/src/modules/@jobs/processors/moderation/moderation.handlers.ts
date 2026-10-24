import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';
import { PhotoScreeningService, SuspensionExpiryService } from '@modules/moderation';
import type { EndSuspensionJob, ScreenPhotoJob } from '../../contracts';
import { isLastAttempt } from '../job-attempts';
import type { JobHandler } from '../job-handler';

/** `moderation.photo-screening`: MOD-3, 3 attempts from the queue defaults; the last one fails closed (MOD-6). */
@Injectable()
export class PhotoScreeningHandler implements JobHandler<ScreenPhotoJob> {
  constructor(private readonly screening: PhotoScreeningService) {}

  handle(job: Job<ScreenPhotoJob>): Promise<unknown> {
    return this.screening.run(job.data.reviewId, isLastAttempt(job));
  }
}

/** `moderation.end-suspension`: lifts a suspension at its end. */
@Injectable()
export class EndSuspensionHandler implements JobHandler<EndSuspensionJob> {
  constructor(private readonly suspensions: SuspensionExpiryService) {}

  handle(job: Job<EndSuspensionJob>): Promise<unknown> {
    return this.suspensions.endSuspension(job.data.userId, job.data.actionId);
  }
}
