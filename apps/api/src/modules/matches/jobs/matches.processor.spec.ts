import type { Job } from 'bullmq';
import { MATCHES_JOBS, type MatchesJob } from './matches.jobs';
import { MatchExpiryService } from '../services/match-expiry.service';
import { createTestingModule } from '@test/index';
import { MatchesProcessor } from './matches.processor';

const job = (name: string, data: unknown) => ({ name, data, id: '1' }) as unknown as Job<MatchesJob>;

describe('MatchesProcessor', () => {
  let processor: MatchesProcessor;
  const expiry = { expire: jest.fn(async () => true) };

  beforeEach(async () => {
    const module = await createTestingModule(
      [MatchesProcessor],
      [{ token: MatchExpiryService, useValue: expiry }],
    );
    processor = module.get(MatchesProcessor);
  });

  it('MAT-62: runs matches.expire with the job data', async () => {
    const data = { matchId: 'm1', expiresAt: 123 };
    expect(await processor.process(job(MATCHES_JOBS.expire, data))).toBe(true);
    expect(expiry.expire).toHaveBeenCalledWith(data);
  });

  it('ignores an unknown job', async () => {
    expect(await processor.process(job('matches.nope', {}))).toBeNull();
    expect(expiry.expire).not.toHaveBeenCalled();
  });

  it('logs failures and worker errors without throwing', () => {
    expect(() => processor.onFailed(undefined, new Error('x'))).not.toThrow();
    expect(() => processor.onFailed(job(MATCHES_JOBS.expire, {}), new Error('x'))).not.toThrow();
    expect(() => processor.onError(new Error('redis'))).not.toThrow();
  });
});
