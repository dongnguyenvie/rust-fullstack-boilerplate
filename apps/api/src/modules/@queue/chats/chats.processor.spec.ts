import type { Job } from 'bullmq';
import { JOB_NAMES, type ChatsJob } from '@queue/core';
import type { CallsService } from '@modules/chats/services/calls.service';
import { ChatsProcessor } from './chats.processor';

const job = (name: string, data: unknown) => ({ name, id: '1', data }) as unknown as Job<ChatsJob>;

describe('ChatsProcessor', () => {
  const calls = { timeout: jest.fn() };
  const processor = new ChatsProcessor(calls as unknown as CallsService);

  it('CHA-110, CHA-113: runs the call timeout job and returns whether it changed the call', async () => {
    calls.timeout.mockResolvedValue(true);
    await expect(
      processor.process(job(JOB_NAMES.chats.callTimeout, { callId: 'k1', kind: 'ring' })),
    ).resolves.toBe(true);
    expect(calls.timeout).toHaveBeenCalledWith({ callId: 'k1', kind: 'ring' });
  });

  it('ignores an unknown job', async () => {
    await expect(processor.process(job('chats.unknown', {}))).resolves.toBeNull();
    expect(calls.timeout).not.toHaveBeenCalled();
  });

  it('a failing job propagates so BullMQ records it', async () => {
    calls.timeout.mockRejectedValue(new Error('db down'));
    await expect(
      processor.process(job(JOB_NAMES.chats.callTimeout, { callId: 'k1', kind: 'limit' })),
    ).rejects.toThrow('db down');
  });

  it('worker events only log', () => {
    expect(() => processor.onFailed(undefined, new Error('x'))).not.toThrow();
    expect(() => processor.onFailed(job('a', {}), new Error('x'))).not.toThrow();
    expect(() => processor.onError(new Error('x'))).not.toThrow();
  });
});
