import { SUBSCRIPTION_OPTIONS_METADATA } from '@nestjs/graphql/dist/graphql.constants';
import { CallEventType } from '@repo/core';
import { createPubSubFake } from '@test/index';
import type { MemberPrincipal } from '@core/auth/principals';
import type { ProfilesService } from '@modules/profiles';
import { CALL_TOPICS } from './chats.events';
import { ChatsCallsResolver } from './chats-calls.resolver';
import type { CallsService } from './services/calls.service';
import type { Call } from './dtos/call.dto';

const ME = 'user-1';
const user = { id: ME } as MemberPrincipal;

describe('ChatsCallsResolver', () => {
  let resolver: ChatsCallsResolver;
  let pubsub: ReturnType<typeof createPubSubFake>;
  const calls = {
    setVideoCalls: jest.fn(),
    startCall: jest.fn(),
    answerCall: jest.fn(),
    declineCall: jest.fn(),
    endCall: jest.fn(),
    joinCall: jest.fn(),
    keepAlive: jest.fn(),
    activeCall: jest.fn(),
    callFor: jest.fn(),
    settings: jest.fn(),
  };
  const profiles = { publicProfiles: jest.fn() };

  const options = () =>
    Reflect.getMetadata(SUBSCRIPTION_OPTIONS_METADATA, ChatsCallsResolver.prototype.callChanged) as {
      filter: (payload: unknown, variables: unknown, context: unknown) => boolean;
      resolve: (payload: unknown) => Promise<unknown>;
    };

  beforeEach(() => {
    pubsub = createPubSubFake();
    // Built directly: the member guards would pull their own dependencies into a testing module.
    resolver = new ChatsCallsResolver(
      calls as unknown as CallsService,
      profiles as unknown as ProfilesService,
      pubsub,
    );
  });

  it('CHA-109..113: each mutation calls the service as the signed-in member and wraps the payload', async () => {
    const cases = [
      ['startCall', { conversationId: 'c1' }, 'c1'],
      ['answerCall', { callId: 'k1' }, 'k1'],
      ['declineCall', { callId: 'k1' }, 'k1'],
      ['endCall', { callId: 'k1' }, 'k1'],
      ['joinCall', { callId: 'k1' }, 'k1'],
    ] as const;
    for (const [method, input, arg] of cases) {
      calls[method].mockResolvedValue({ id: 'k1' });
      const run = resolver[method].bind(resolver) as (u: MemberPrincipal, i: unknown) => Promise<unknown>;
      await expect(run(user, input)).resolves.toEqual({ call: { id: 'k1' } });
      expect(calls[method]).toHaveBeenCalledWith(ME, arg);
    }
    calls.keepAlive.mockResolvedValue(true);
    await expect(resolver.keepCallAlive(user, { callId: 'k1' })).resolves.toEqual({ ok: true });
    calls.setVideoCalls.mockResolvedValue({ mine: true, theirs: false, unlocked: false });
    await expect(resolver.setVideoCalls(user, { conversationId: 'c1', enabled: true })).resolves.toEqual({
      videoCalls: { mine: true, theirs: false, unlocked: false },
    });
    expect(calls.setVideoCalls).toHaveBeenCalledWith(ME, 'c1', true);
    calls.activeCall.mockResolvedValue(null);
    await expect(resolver.activeCall(user)).resolves.toEqual({ call: null });
  });

  it('CHA-118: callChanged listens on the call topic', () => {
    resolver.callChanged();
    expect(pubsub.asyncIterator).toHaveBeenCalledWith(CALL_TOPICS.events);
  });

  it('CHA-118: callChanged reaches only its recipient', () => {
    const { filter } = options();
    const payload = { recipientId: ME, type: CallEventType.RINGING, conversationId: 'c1', callId: 'k1' };
    expect(filter(payload, {}, { req: { user: { id: ME } } })).toBe(true);
    expect(filter(payload, {}, { req: { user: { id: 'user-2' } } })).toBe(false);
    expect(filter(payload, {}, {})).toBe(false);
  });

  it('CHA-118: a call event carries the call as the recipient sees it', async () => {
    const resolve = options().resolve.bind(resolver);
    calls.callFor.mockResolvedValue({ id: 'k1', outgoing: false });
    await expect(
      resolve({ recipientId: ME, type: CallEventType.ACCEPTED, conversationId: 'c1', callId: 'k1' }),
    ).resolves.toEqual({
      type: CallEventType.ACCEPTED,
      conversationId: 'c1',
      call: { id: 'k1', outgoing: false },
      videoCalls: null,
    });
    expect(calls.callFor).toHaveBeenCalledWith(ME, 'k1');
  });

  it('CHA-102: a settings event carries the switches and no call', async () => {
    const resolve = options().resolve.bind(resolver);
    calls.settings.mockResolvedValue({ mine: false, theirs: true, unlocked: false });
    await expect(
      resolve({ recipientId: ME, type: CallEventType.SETTINGS_CHANGED, conversationId: 'c1', callId: null }),
    ).resolves.toEqual({
      type: CallEventType.SETTINGS_CHANGED,
      conversationId: 'c1',
      call: null,
      videoCalls: { mine: false, theirs: true, unlocked: false },
    });
    expect(calls.callFor).not.toHaveBeenCalled();
  });

  it('the other member’s profile is looked up as the viewer', async () => {
    profiles.publicProfiles.mockResolvedValue(new Map([['user-2', { id: 'user-2' }]]));
    const call = { outgoing: true, callerId: ME, calleeId: 'user-2', otherUserId: 'user-2' } as Call;
    await expect(resolver.other(call)).resolves.toEqual({ id: 'user-2' });
    expect(profiles.publicProfiles).toHaveBeenCalledWith(ME, ['user-2']);
    profiles.publicProfiles.mockResolvedValue(new Map());
    await expect(
      resolver.other({ ...call, outgoing: false, callerId: 'user-2', calleeId: ME }),
    ).resolves.toBeNull();
    expect(profiles.publicProfiles).toHaveBeenLastCalledWith(ME, ['user-2']);
  });
});
