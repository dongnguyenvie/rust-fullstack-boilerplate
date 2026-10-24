import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { jobId, QUEUES, type RevokeAppleGrantJob, type UsersJob } from '../contracts';
import { addUnique } from './enqueue';

const { jobs } = QUEUES.users;

/** One job per (user, purge date): a re-scheduled purge never collides with the job that re-schedules it. */
const purgeJobId = (userId: string, at: Date) => jobId(jobs.purgeAccount, userId, at.getTime());

/** ENG-484: producer of the `users` lane (ACC-61, ACC-63, ACC-141). */
@Injectable()
export class UsersProducer {
  constructor(@InjectQueue(QUEUES.users.name) private readonly queue: Queue<UsersJob>) {}

  /**
   * Delayed purge at `at`. Returns false when a run is already coming; a lost or exhausted job is
   * added again (ACC-108).
   */
  schedulePurge(userId: string, at: Date): Promise<boolean> {
    return addUnique(
      this.queue,
      jobs.purgeAccount,
      { userId },
      {
        jobId: purgeJobId(userId, at),
        delay: Math.max(0, at.getTime() - Date.now()),
        attempts: 10,
        backoff: { type: 'exponential', delay: 60_000 },
      },
    );
  }

  /** Removes the purge job of `at` unless it is running. */
  async cancelPurge(userId: string, at: Date): Promise<void> {
    const job = await this.queue.getJob(purgeJobId(userId, at));
    if (job && !(await job.isActive())) await job.remove();
  }

  async enqueueAppleRevoke(grant: RevokeAppleGrantJob): Promise<void> {
    await this.queue.add(jobs.revokeAppleGrant, grant, {
      attempts: 10,
      backoff: { type: 'exponential', delay: 60_000 },
    });
  }

  async enqueueDataExport(exportId: string): Promise<void> {
    await addUnique(
      this.queue,
      jobs.buildDataExport,
      { exportId },
      { jobId: jobId(jobs.buildDataExport, exportId) },
    );
  }
}
