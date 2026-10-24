import { Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';
import { TopPicksService } from '@modules/discovery';
import type { TopPicksJob } from '../../contracts';
import type { JobHandler } from '../job-handler';

/** `discovery.top-picks`: DIS-120, the daily fan-out into batches (scheduled, no data). */
@Injectable()
export class TopPicksHandler implements JobHandler {
  constructor(private readonly topPicks: TopPicksService) {}

  handle(): Promise<number> {
    return this.topPicks.runDaily();
  }
}

/** `discovery.top-picks-batch`: DIS-120, one batch of viewers. */
@Injectable()
export class TopPicksBatchHandler implements JobHandler<TopPicksJob> {
  constructor(private readonly topPicks: TopPicksService) {}

  handle(job: Job<TopPicksJob>): Promise<number> {
    return this.topPicks.runBatch(job.data.viewerIds ?? []);
  }
}
