import type { Job } from 'bullmq';
import type { CallsService } from '@modules/chats';
import { QUEUES } from '@jobs/contracts';
import { CallTimeoutHandler } from './chats.handlers';
import { ChatsProcessor } from './chats.processor';

const job = (name: string, data: unknown) => ({ name, id: '1', data }) as unknown as Job;

describe('ChatsProcessor', () => {
  const calls = { timeout: jest.fn() };
  const processor = new ChatsProcessor(new CallTimeoutHandler(calls as unknown as CallsService));

  it('CHA-110, CHA-113: runs the call timeout job and returns whether it changed the call', async () => {
    calls.timeout.mockResolvedValue(true);
    await expect(
      processor.process(job(QUEUES.chats.jobs.callTimeout, { callId: 'k1', kind: 'ring' })),
    ).resolves.toBe(true);
    expect(calls.timeout).toHaveBeenCalledWith({ callId: 'k1', kind: 'ring' });
  });

  it('ENG-485: an unknown job fails instead of completing', async () => {
    await expect(processor.process(job('chats.unknown', {}))).rejects.toThrow('chats.unknown');
    expect(calls.timeout).not.toHaveBeenCalled();
  });

  it('a failing job propagates so BullMQ records it', async () => {
    calls.timeout.mockRejectedValue(new Error('db down'));
    await expect(
      processor.process(job(QUEUES.chats.jobs.callTimeout, { callId: 'k1', kind: 'limit' })),
    ).rejects.toThrow('db down');
  });

  it('worker events only log', () => {
    expect(() => processor.onFailed(undefined, new Error('x'))).not.toThrow();
    expect(() => processor.onFailed(job('a', {}), new Error('x'))).not.toThrow();
    expect(() => processor.onError(new Error('x'))).not.toThrow();
  });
});
