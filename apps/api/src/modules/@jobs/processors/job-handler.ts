import type { Job } from 'bullmq';

/** ENG-485: runs one job name. Thin: calls one service method and logs the outcome; throws to retry. */
export interface JobHandler<T = unknown> {
  handle(job: Job<T>): Promise<unknown>;
}

/** Keyed by every job name on the lane, so a name added to QUEUES without a handler fails to compile. */
export type JobHandlers<Name extends string> = Record<Name, JobHandler<never>>;

/** ⛔ An unknown name throws: a producer ahead of this worker or a renamed job must fail, not complete. */
export async function dispatch<Name extends string>(handlers: JobHandlers<Name>, job: Job): Promise<unknown> {
  if (!Object.hasOwn(handlers, job.name)) throw new Error(`No handler for job ${job.name} (${job.id})`);
  return (handlers as Record<string, JobHandler<never>>)[job.name]!.handle(job as Job<never>);
}
