import type { JobsOptions, Queue } from 'bullmq';

/** States in which a job under the id will still run: adding again would be a duplicate. */
const PENDING = new Set(['waiting', 'waiting-children', 'active', 'delayed', 'prioritized']);

/**
 * ENG-484: add a job under a fixed jobId, unless a run is already coming.
 * BullMQ treats an existing jobId as a no-op in EVERY state, and `removeOnFail: 100` keeps an
 * exhausted job around to swallow every later add under its id. So: waiting / active / delayed /
 * prioritized → no-op (a run is coming); completed / failed → remove it, then add.
 * Returns whether a job was added.
 */
export async function addUnique<T>(
  queue: Queue<T>,
  name: string,
  data: T,
  opts: JobsOptions & { jobId: string },
): Promise<boolean> {
  const existing = await queue.getJob(opts.jobId);
  if (existing) {
    if (PENDING.has(await existing.getState())) return false;
    await existing.remove();
  }
  await queue.add(name as never, data as never, opts);
  return true;
}
