import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { jobId, QUEUES, type MatchesJob } from '../contracts';
import { addUnique } from './enqueue';

const { jobs } = QUEUES.matches;

/** ENG-484: producer of the `matches` lane (MAT-62). */
@Injectable()
export class MatchesProducer {
  constructor(@InjectQueue(QUEUES.matches.name) private readonly queue: Queue<MatchesJob>) {}

  /** Delayed expiry at `expiresAt` (ms); the id carries the time so an extend gets a new job. */
  async scheduleExpire(matchId: string, expiresAt: number): Promise<void> {
    await addUnique(
      this.queue,
      jobs.expire,
      { matchId, expiresAt },
      { jobId: jobId(jobs.expire, matchId, expiresAt), delay: Math.max(0, expiresAt - Date.now()) },
    );
  }
}
