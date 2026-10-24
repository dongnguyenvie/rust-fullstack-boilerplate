import type { Job } from 'bullmq';
import { MatchExpiryService } from '@modules/matches';
import { QUEUES } from '@jobs/contracts';
import { createTestingModule } from '@test/index';
import { MatchExpireHandler } from './matches.handlers';
import { MatchesProcessor } from './matches.processor';

const job = (name: string, data: unknown) => ({ name, data, id: '1' }) as unknown as Job;

describe('MatchesProcessor', () => {
  let processor: MatchesProcessor;
  const expiry = { expire: jest.fn(async () => true) };

  beforeEach(async () => {
    const module = await createTestingModule(
      [MatchesProcessor, MatchExpireHandler],
      [{ token: MatchExpiryService, useValue: expiry }],
    );
    processor = module.get(MatchesProcessor);
  });

  it('MAT-62: runs matches.expire with the job data', async () => {
    const data = { matchId: 'm1', expiresAt: 123 };
    expect(await processor.process(job(QUEUES.matches.jobs.expire, data))).toBe(true);
    expect(expiry.expire).toHaveBeenCalledWith(data);
  });

  it('ENG-485: an unknown job fails instead of completing', async () => {
    await expect(processor.process(job('matches.nope', {}))).rejects.toThrow('matches.nope');
    expect(expiry.expire).not.toHaveBeenCalled();
  });

  it('logs failures and worker errors without throwing', () => {
    expect(() => processor.onFailed(undefined, new Error('x'))).not.toThrow();
    expect(() => processor.onFailed(job(QUEUES.matches.jobs.expire, {}), new Error('x'))).not.toThrow();
    expect(() => processor.onError(new Error('redis'))).not.toThrow();
  });
});
