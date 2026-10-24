import type { Queue } from 'bullmq';
import { addUnique } from './enqueue';

const OPTS = { jobId: 'lane:job:1', delay: 5 };

function queueWith(state?: string) {
  const existing = state
    ? { getState: jest.fn(async () => state), remove: jest.fn(async () => undefined) }
    : undefined;
  const queue = { getJob: jest.fn(async () => existing), add: jest.fn(async () => ({})) };
  return { queue, existing, typed: queue as unknown as Queue<{ id: number }> };
}

describe('addUnique (ENG-484)', () => {
  it('adds when no job has the id', async () => {
    const { queue, typed } = queueWith();
    await expect(addUnique(typed, 'lane.job', { id: 1 }, OPTS)).resolves.toBe(true);
    expect(queue.getJob).toHaveBeenCalledWith('lane:job:1');
    expect(queue.add).toHaveBeenCalledWith('lane.job', { id: 1 }, OPTS);
  });

  it.each(['waiting', 'delayed', 'active', 'prioritized', 'waiting-children'])(
    'is a no-op while the job is %s (a run is coming)',
    async (state) => {
      const { queue, existing, typed } = queueWith(state);
      await expect(addUnique(typed, 'lane.job', { id: 1 }, OPTS)).resolves.toBe(false);
      expect(existing!.remove).not.toHaveBeenCalled();
      expect(queue.add).not.toHaveBeenCalled();
    },
  );

  it.each(['failed', 'completed'])('removes a %s job, then adds it again', async (state) => {
    const { queue, existing, typed } = queueWith(state);
    await expect(addUnique(typed, 'lane.job', { id: 1 }, OPTS)).resolves.toBe(true);
    expect(existing!.remove).toHaveBeenCalledTimes(1);
    expect(queue.add).toHaveBeenCalledWith('lane.job', { id: 1 }, OPTS);
    expect(existing!.remove.mock.invocationCallOrder[0]).toBeLessThan(queue.add.mock.invocationCallOrder[0]!);
  });
});
