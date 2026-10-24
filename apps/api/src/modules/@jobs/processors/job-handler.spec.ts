import type { Job } from 'bullmq';
import { dispatch } from './job-handler';

const job = (name: string) => ({ name, id: '7', data: { x: 1 } }) as unknown as Job;

describe('dispatch (ENG-485)', () => {
  const handlers = {
    'lane.a': { handle: jest.fn(async () => 'a') },
    'lane.b': { handle: jest.fn(async () => 'b') },
  };

  it('routes a job to the handler of its name', async () => {
    const a = job('lane.a');
    await expect(dispatch(handlers, a)).resolves.toBe('a');
    expect(handlers['lane.a'].handle).toHaveBeenCalledWith(a);
    expect(handlers['lane.b'].handle).not.toHaveBeenCalled();
  });

  it.each(['lane.c', 'toString', '__proto__'])('throws on the unknown name %s', async (name) => {
    await expect(dispatch(handlers, job(name))).rejects.toThrow(`No handler for job ${name} (7)`);
  });
});
