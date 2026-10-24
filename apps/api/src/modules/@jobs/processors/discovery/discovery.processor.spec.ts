import type { Job } from 'bullmq';
import type { TopPicksService } from '@modules/discovery';
import { QUEUES, type DiscoveryJob } from '@jobs/contracts';
import { TopPicksBatchHandler, TopPicksHandler } from './discovery.handlers';
import { DiscoveryProcessor } from './discovery.processor';

describe('DiscoveryProcessor', () => {
  const topPicks = { runDaily: jest.fn(async () => 3), runBatch: jest.fn(async () => 2) };
  const service = topPicks as unknown as TopPicksService;
  const processor = new DiscoveryProcessor(new TopPicksHandler(service), new TopPicksBatchHandler(service));
  const job = (name: string, data: Partial<DiscoveryJob> = {}) => ({ name, data, id: '1' }) as unknown as Job;
  const { jobs } = QUEUES.discovery;

  it('DIS-120: the daily job fans out', async () => {
    expect(await processor.process(job(jobs.topPicks))).toBe(3);
  });

  it('DIS-120: a batch job computes its viewers', async () => {
    expect(await processor.process(job(jobs.topPicksBatch, { viewerIds: ['a', 'b'] }))).toBe(2);
    expect(topPicks.runBatch).toHaveBeenCalledWith(['a', 'b']);
  });

  it('a batch without viewers runs an empty batch', async () => {
    await processor.process(job(jobs.topPicksBatch));
    expect(topPicks.runBatch).toHaveBeenCalledWith([]);
  });

  it('ENG-485: an unknown job fails instead of completing', async () => {
    await expect(processor.process(job('other'))).rejects.toThrow('other');
    expect(topPicks.runDaily).not.toHaveBeenCalled();
  });

  it('worker failures and errors are logged, never thrown', () => {
    expect(() => processor.onFailed(undefined, new Error('x'))).not.toThrow();
    expect(() => processor.onFailed(job('n'), new Error('x'))).not.toThrow();
    expect(() => processor.onError(new Error('x'))).not.toThrow();
  });
});
