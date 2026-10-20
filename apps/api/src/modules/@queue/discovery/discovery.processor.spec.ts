import type { Job } from 'bullmq';
import { JOB_NAMES, type DiscoveryJob } from '@queue/core';
import type { TopPicksService } from '@modules/discovery/services/top-picks.service';
import { DiscoveryProcessor } from './discovery.processor';

describe('DiscoveryProcessor', () => {
  const topPicks = { runDaily: jest.fn(async () => 3), runBatch: jest.fn(async () => 2) };
  const processor = new DiscoveryProcessor(topPicks as unknown as TopPicksService);
  const job = (name: string, data: Partial<DiscoveryJob> = {}) =>
    ({ name, data, id: '1' }) as unknown as Job<DiscoveryJob>;

  it('DIS-120: the daily job fans out', async () => {
    expect(await processor.process(job(JOB_NAMES.discovery.topPicks))).toBe(3);
  });

  it('DIS-120: a batch job computes its viewers', async () => {
    expect(await processor.process(job(JOB_NAMES.discovery.topPicksBatch, { viewerIds: ['a', 'b'] }))).toBe(
      2,
    );
    expect(topPicks.runBatch).toHaveBeenCalledWith(['a', 'b']);
  });

  it('a batch without viewers runs an empty batch', async () => {
    await processor.process(job(JOB_NAMES.discovery.topPicksBatch));
    expect(topPicks.runBatch).toHaveBeenCalledWith([]);
  });

  it('ignores an unknown job', async () => {
    expect(await processor.process(job('other'))).toBeNull();
    expect(topPicks.runDaily).not.toHaveBeenCalled();
  });

  it('worker failures and errors are logged, never thrown', () => {
    expect(() => processor.onFailed(undefined, new Error('x'))).not.toThrow();
    expect(() => processor.onFailed(job('n'), new Error('x'))).not.toThrow();
    expect(() => processor.onError(new Error('x'))).not.toThrow();
  });
});
