import { getQueueToken } from '@nestjs/bullmq';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CallEndReason, CallEventType, CallStatus, ChatErrorCode } from '@repo/core';
import {
  buildCallSession,
  buildConversationMember,
  createEventsSpy,
  createPrismaMock,
  createPubSubFake,
  createQueueFake,
  createTestingModule,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  type PrismaMock,
  type QueueFake,
} from '@test/index';
import type { CallSession } from '@core/prisma/generated';
import { PubSubService } from '@core/graphql/pubsub.service';
import { PrismaService } from '@core/prisma/prisma.service';
import { QUEUES } from '@jobs/contracts';
import { ChatsProducer } from '@jobs/producers';
import { CALL_EVENTS, CALL_TOPICS, type CallEventPayload } from '../chats.events';
import { ChatError } from '../chats.errors';
import { StubVideoProvider, VIDEO_PROVIDER } from '../providers/video.provider';
import { CallsService, toCall } from './calls.service';
import { ChatAccessService } from './chat-access.service';
import { ChatLimitsService } from './chat-limits.service';
import { ChatMessagesService } from './chat-messages.service';

const CALLER = '00000000-0000-4000-8000-00000000000a';
const CALLEE = '00000000-0000-4000-8000-00000000000b';
const CONVERSATION = 'conv-1';
const SECOND = 1000;
const ACTIVE: string[] = [CallStatus.RINGING, CallStatus.ONGOING];

async function expectCode(promise: Promise<unknown>, code: ChatErrorCode) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ChatError);
  expect((error as ChatError).code).toBe(code);
}

type Where = { id?: string; status?: string | { in: string[] }; OR?: Record<string, unknown>[] };

const statusMatches = (call: CallSession, status: Where['status']) =>
  status === undefined ||
  (typeof status === 'string' ? call.status === status : status.in.includes(call.status));

/** Involves one of the users named in an `OR: [{ callerId }, { calleeId }]` filter. */
function involves(call: CallSession, or: Where['OR']): boolean {
  if (!or) return true;
  const ids = or.flatMap((clause) =>
    Object.values(clause).flatMap((v) => (typeof v === 'string' ? [v] : ((v as { in: string[] }).in ?? []))),
  );
  return ids.includes(call.callerId) || ids.includes(call.calleeId);
}

/** `callSession` delegate over an in-memory table, with the conditional updates the service relies on. */
function callTable(prisma: PrismaMock) {
  const rows = new Map<string, CallSession>();
  const matching = (where: Where) =>
    [...rows.values()].filter(
      (c) => (!where.id || c.id === where.id) && statusMatches(c, where.status) && involves(c, where.OR),
    );
  prisma.callSession.findUnique.mockImplementation(
    (async ({ where }: { where: { id: string } }) => rows.get(where.id) ?? null) as never,
  );
  prisma.callSession.findUniqueOrThrow.mockImplementation((async ({ where }: { where: { id: string } }) => {
    const row = rows.get(where.id);
    if (!row) throw new Error('not found');
    return row;
  }) as never);
  prisma.callSession.findMany.mockImplementation((async ({ where }: { where: Where }) =>
    matching(where)) as never);
  prisma.callSession.findFirst.mockImplementation(
    (async ({ where }: { where: Where }) => matching(where)[0] ?? null) as never,
  );
  prisma.callSession.count.mockImplementation(
    (async ({ where }: { where: Where }) => matching(where).length) as never,
  );
  prisma.callSession.create.mockImplementation((async ({ data }: { data: Partial<CallSession> }) => {
    const row = buildCallSession({ ...data, createdAt: new Date() });
    rows.set(row.id, row);
    return row;
  }) as never);
  prisma.callSession.updateMany.mockImplementation((async ({
    where,
    data,
  }: {
    where: Where;
    data: Partial<CallSession>;
  }) => {
    const hit = matching(where);
    for (const row of hit) rows.set(row.id, { ...row, ...data });
    return { count: hit.length };
  }) as never);
  return {
    rows,
    put: (o: Partial<CallSession> = {}) => {
      const row = buildCallSession({
        conversationId: CONVERSATION,
        callerId: CALLER,
        calleeId: CALLEE,
        ...o,
      });
      rows.set(row.id, row);
      return row;
    },
    get: (id: string) => rows.get(id)!,
  };
}

describe('CallsService', () => {
  let service: CallsService;
  let prisma: PrismaMock;
  let table: ReturnType<typeof callTable>;
  let pubsub: ReturnType<typeof createPubSubFake>;
  let events: ReturnType<typeof createEventsSpy>;
  let queue: QueueFake;
  let video: StubVideoProvider;
  const chats = { access: jest.fn(), canAccess: jest.fn(), addCallLog: jest.fn() };
  const limits = { consumeCallStart: jest.fn() };

  /** `ChatAccessService.access` for a reachable conversation; both switches on unless said otherwise. */
  function reachable(callerOn = true, calleeOn = true) {
    chats.access.mockImplementation(async (userId: string) => {
      const otherId = userId === CALLER ? CALLEE : CALLER;
      const on = (id: string) => (id === CALLER ? callerOn : calleeOn);
      return {
        conversationId: CONVERSATION,
        matchId: 'match-1',
        me: buildConversationMember({ conversationId: CONVERSATION, userId, videoCallsEnabled: on(userId) }),
        other: buildConversationMember({
          conversationId: CONVERSATION,
          userId: otherId,
          videoCallsEnabled: on(otherId),
        }),
        lastMessageId: null,
      };
    });
    chats.canAccess.mockResolvedValue(true);
  }

  const published = () =>
    pubsub.on(CALL_TOPICS.events).map((p) => {
      const { recipientId, type } = p.payload as CallEventPayload;
      return `${type}>${recipientId === CALLER ? 'caller' : 'callee'}`;
    });

  beforeEach(async () => {
    prisma = createPrismaMock();
    table = callTable(prisma);
    pubsub = createPubSubFake();
    events = createEventsSpy();
    queue = createQueueFake();
    video = new StubVideoProvider();
    jest.spyOn(video, 'createRoom');
    jest.spyOn(video, 'closeRoom');
    chats.addCallLog.mockResolvedValue(undefined);
    limits.consumeCallStart.mockResolvedValue(undefined);
    prisma.user.findUnique.mockResolvedValue({ firstName: 'Lan' } as never);
    reachable();
    const module = await createTestingModule(
      [CallsService, ChatsProducer],
      [
        { token: PrismaService, useValue: prisma },
        { token: ChatAccessService, useValue: chats },
        { token: ChatMessagesService, useValue: chats },
        { token: ChatLimitsService, useValue: limits },
        { token: PubSubService, useValue: pubsub },
        { token: EventEmitter2, useValue: events },
        { token: VIDEO_PROVIDER, useValue: video },
        { token: getQueueToken(QUEUES.chats.name), useValue: queue },
      ],
    );
    service = module.get(CallsService);
  });

  afterEach(useRealClock);

  describe('setVideoCalls (CHA-100..103)', () => {
    it('CHA-100, CHA-102: stores my switch, returns the pair settings and tells both members', async () => {
      reachable(false, true);
      await expect(service.setVideoCalls(CALLER, CONVERSATION, true)).resolves.toEqual({
        mine: true,
        theirs: true,
        unlocked: true,
      });
      expect(prisma.conversationMember.update).toHaveBeenCalledWith({
        where: { conversationId_userId: { conversationId: CONVERSATION, userId: CALLER } },
        data: { videoCallsEnabled: true },
      });
      expect(published()).toEqual([
        `${CallEventType.SETTINGS_CHANGED}>caller`,
        `${CallEventType.SETTINGS_CHANGED}>callee`,
      ]);
    });

    it('CHA-102: turning it off ends a ringing or running call with reason LOCKED', async () => {
      const call = table.put({ status: CallStatus.ONGOING, answeredAt: TEST_NOW });
      await expect(service.setVideoCalls(CALLEE, CONVERSATION, false)).resolves.toMatchObject({
        mine: false,
        unlocked: false,
      });
      expect(table.get(call.id)).toMatchObject({ status: CallStatus.ENDED, endReason: CallEndReason.LOCKED });
      expect(video.closeRoom).toHaveBeenCalledWith(call.room);
    });

    it('CHA-103: an unreachable conversation is NOT_FOUND', async () => {
      chats.access.mockRejectedValue(new ChatError(ChatErrorCode.NOT_FOUND));
      await expectCode(service.setVideoCalls(CALLER, CONVERSATION, true), ChatErrorCode.NOT_FOUND);
      expect(prisma.conversationMember.update).not.toHaveBeenCalled();
    });

    it('CHA-101: settings as one member sees them; null for a non-member', async () => {
      prisma.conversationMember.findMany.mockResolvedValue([
        buildConversationMember({ userId: CALLER, videoCallsEnabled: true }),
        buildConversationMember({ userId: CALLEE, videoCallsEnabled: false }),
      ]);
      expect(await service.settings(CALLEE, CONVERSATION)).toEqual({
        mine: false,
        theirs: true,
        unlocked: false,
      });
      prisma.conversationMember.findMany.mockResolvedValue([]);
      expect(await service.settings(CALLEE, CONVERSATION)).toBeNull();
    });
  });

  describe('startCall (CHA-109, CHA-110)', () => {
    it('rings the callee: room created, ring timeout queued, events and the caller’s join', async () => {
      const call = await service.startCall(CALLER, CONVERSATION);
      expect(call).toMatchObject({
        status: CallStatus.RINGING,
        callerId: CALLER,
        calleeId: CALLEE,
        outgoing: true,
        otherUserId: CALLEE,
      });
      expect(call.join).toMatchObject({
        provider: 'stub',
        token: 'stub',
        room: `call_${call.id}`,
        url: null,
      });
      expect(table.get(call.id)).toMatchObject({ provider: 'stub', room: `call_${call.id}` });
      expect(video.createRoom).toHaveBeenCalledWith(`call_${call.id}`);
      expect(queue.named(QUEUES.chats.jobs.callTimeout)).toEqual([
        {
          name: QUEUES.chats.jobs.callTimeout,
          data: { callId: call.id, kind: 'ring' },
          opts: { jobId: `chats:call-timeout:${call.id}-ring`, delay: 30 * SECOND },
        },
      ]);
      expect(events.named(CALL_EVENTS.ringing)[0]?.payload).toEqual({
        callId: call.id,
        conversationId: CONVERSATION,
        callerId: CALLER,
        calleeId: CALLEE,
      });
      expect(published()).toEqual([`${CallEventType.RINGING}>caller`, `${CallEventType.RINGING}>callee`]);
      expect(limits.consumeCallStart).toHaveBeenCalledWith(CALLER, CONVERSATION);
    });

    it.each([
      [false, true],
      [true, false],
    ])('CALLS_LOCKED unless both switches are on (caller %s, callee %s)', async (callerOn, calleeOn) => {
      reachable(callerOn, calleeOn);
      await expectCode(service.startCall(CALLER, CONVERSATION), ChatErrorCode.CALLS_LOCKED);
      expect(limits.consumeCallStart).not.toHaveBeenCalled();
      expect(table.rows.size).toBe(0);
    });

    it('CHA-103: an unreachable conversation is NOT_FOUND', async () => {
      chats.access.mockRejectedValue(new ChatError(ChatErrorCode.NOT_FOUND));
      await expectCode(service.startCall(CALLER, CONVERSATION), ChatErrorCode.NOT_FOUND);
    });

    it.each([
      ['the caller', { callerId: CALLER, calleeId: 'someone' }],
      ['the callee', { callerId: 'someone', calleeId: CALLEE }],
    ])('CALL_BUSY when %s already has an active call in any conversation', async (_label, o) => {
      table.put({ ...o, conversationId: 'conv-other', createdAt: new Date() });
      await expectCode(service.startCall(CALLER, CONVERSATION), ChatErrorCode.CALL_BUSY);
      expect(table.rows.size).toBe(1);
      expect(pubsub.published).toHaveLength(0);
    });

    it('serializes crossing starts with a lock per member, in id order', async () => {
      await service.startCall(CALLEE, CONVERSATION);
      const keys = prisma.$executeRawUnsafe.mock.calls.map((c) => c[1]);
      expect(keys).toEqual([`call:${CALLER}`, `call:${CALLEE}`]);
    });

    it('RATE_LIMITED from the start limits creates no call', async () => {
      limits.consumeCallStart.mockRejectedValue(
        new ChatError(ChatErrorCode.RATE_LIMITED, { retryAfterSeconds: 10 }),
      );
      await expectCode(service.startCall(CALLER, CONVERSATION), ChatErrorCode.RATE_LIMITED);
      expect(table.rows.size).toBe(0);
    });

    it('CHA-110: a stale ringing call left by a lost job is settled as MISSED first, so the new call goes through', async () => {
      const clock = useFixedClock();
      const stale = table.put({ createdAt: clock.now() });
      clock.advance(31 * SECOND);
      await expect(service.startCall(CALLER, CONVERSATION)).resolves.toMatchObject({
        status: CallStatus.RINGING,
      });
      expect(table.get(stale.id).status).toBe(CallStatus.MISSED);
    });

    it('still returns the call when the timeout cannot be queued (the sweep settles it)', async () => {
      queue.add.mockRejectedValue(new Error('redis down'));
      await expect(service.startCall(CALLER, CONVERSATION)).resolves.toMatchObject({
        status: CallStatus.RINGING,
      });
    });
  });

  describe('answerCall (CHA-111)', () => {
    it('moves a ringing call to ONGOING, queues the 2 h limit and returns the callee’s join', async () => {
      const clock = useFixedClock();
      const ringing = table.put();
      const call = await service.answerCall(CALLEE, ringing.id);
      expect(call).toMatchObject({ status: CallStatus.ONGOING, answeredAt: clock.now(), outgoing: false });
      expect(call.join).toMatchObject({ room: ringing.room });
      expect(queue.jobs).toEqual([
        expect.objectContaining({
          data: { callId: ringing.id, kind: 'limit' },
          opts: expect.objectContaining({ delay: 2 * 3600 * SECOND }),
        }),
      ]);
      expect(published()).toEqual([`${CallEventType.ACCEPTED}>caller`, `${CallEventType.ACCEPTED}>callee`]);
    });

    it('a call no longer ringing comes back unchanged (second device)', async () => {
      const ongoing = table.put({ status: CallStatus.ONGOING, answeredAt: TEST_NOW });
      await expect(service.answerCall(CALLEE, ongoing.id)).resolves.toMatchObject({
        status: CallStatus.ONGOING,
        join: null,
      });
      expect(pubsub.published).toHaveLength(0);
    });

    it('losing the race to another device returns the current call without a join', async () => {
      const ringing = table.put();
      prisma.callSession.updateMany.mockImplementationOnce((async () => {
        table.rows.set(ringing.id, { ...ringing, status: CallStatus.ONGOING });
        return { count: 0 };
      }) as never);
      await expect(service.answerCall(CALLEE, ringing.id)).resolves.toMatchObject({
        status: CallStatus.ONGOING,
        join: null,
      });
      expect(queue.jobs).toHaveLength(0);
    });

    it.each([
      ['the caller', CALLER],
      ['a stranger', 'stranger'],
    ])('NOT_FOUND for %s', async (_label, userId) => {
      const ringing = table.put();
      await expectCode(service.answerCall(userId, ringing.id), ChatErrorCode.NOT_FOUND);
      await expectCode(service.answerCall(CALLEE, 'missing'), ChatErrorCode.NOT_FOUND);
    });

    it('CHA-115: an unreachable pair ends the call (UNAVAILABLE) and answers NOT_FOUND', async () => {
      const ringing = table.put();
      chats.canAccess.mockResolvedValue(false);
      await expectCode(service.answerCall(CALLEE, ringing.id), ChatErrorCode.NOT_FOUND);
      expect(table.get(ringing.id)).toMatchObject({
        status: CallStatus.ENDED,
        endReason: CallEndReason.UNAVAILABLE,
      });
    });
  });

  describe('declineCall (CHA-111)', () => {
    it('the callee declines a ringing call', async () => {
      const ringing = table.put();
      await expect(service.declineCall(CALLEE, ringing.id)).resolves.toMatchObject({
        status: CallStatus.DECLINED,
        durationS: null,
      });
      expect(published()).toEqual([`${CallEventType.DECLINED}>caller`, `${CallEventType.DECLINED}>callee`]);
      expect(chats.addCallLog).toHaveBeenCalledWith(
        expect.objectContaining({ id: ringing.id, status: CallStatus.DECLINED, durationS: null }),
      );
    });

    it('a call that left RINGING comes back unchanged', async () => {
      const missed = table.put({ status: CallStatus.MISSED });
      await expect(service.declineCall(CALLEE, missed.id)).resolves.toMatchObject({
        status: CallStatus.MISSED,
      });
      expect(chats.addCallLog).not.toHaveBeenCalled();
    });

    it('the caller cannot decline (NOT_FOUND)', async () => {
      const ringing = table.put();
      await expectCode(service.declineCall(CALLER, ringing.id), ChatErrorCode.NOT_FOUND);
    });
  });

  describe('endCall (CHA-112, CHA-114)', () => {
    it('the caller hanging up while ringing cancels', async () => {
      const ringing = table.put();
      await expect(service.endCall(CALLER, ringing.id)).resolves.toMatchObject({
        status: CallStatus.CANCELLED,
      });
      expect(published()[0]).toBe(`${CallEventType.CANCELLED}>caller`);
    });

    it('the callee hanging up while ringing declines', async () => {
      const ringing = table.put();
      await expect(service.endCall(CALLEE, ringing.id)).resolves.toMatchObject({
        status: CallStatus.DECLINED,
      });
    });

    it('while ongoing it ends with durationS = endedAt - answeredAt, closes the room and writes the call log', async () => {
      const clock = useFixedClock();
      const ongoing = table.put({ status: CallStatus.ONGOING, answeredAt: clock.now() });
      clock.advance(754 * SECOND);
      const call = await service.endCall(CALLEE, ongoing.id);
      expect(call).toMatchObject({ status: CallStatus.ENDED, durationS: 754, endReason: null });
      expect(video.closeRoom).toHaveBeenCalledWith(ongoing.room);
      expect(chats.addCallLog).toHaveBeenCalledWith(
        expect.objectContaining({
          id: ongoing.id,
          callerId: CALLER,
          status: CallStatus.ENDED,
          durationS: 754,
        }),
      );
      expect(published()).toEqual([`${CallEventType.ENDED}>caller`, `${CallEventType.ENDED}>callee`]);
    });

    it('a final call comes back unchanged, with no second log or event', async () => {
      const ended = table.put({
        status: CallStatus.ENDED,
        answeredAt: TEST_NOW,
        endedAt: new Date(TEST_NOW.getTime() + 5 * SECOND),
      });
      await expect(service.endCall(CALLER, ended.id)).resolves.toMatchObject({
        status: CallStatus.ENDED,
        durationS: 5,
      });
      expect(chats.addCallLog).not.toHaveBeenCalled();
      expect(pubsub.published).toHaveLength(0);
    });

    it('a racing finish does nothing twice', async () => {
      const ringing = table.put();
      prisma.callSession.updateMany.mockResolvedValueOnce({ count: 0 });
      await service.endCall(CALLER, ringing.id);
      expect(video.closeRoom).not.toHaveBeenCalled();
      expect(chats.addCallLog).not.toHaveBeenCalled();
    });

    it('a failing call log does not stop the end from being announced', async () => {
      const ringing = table.put();
      chats.addCallLog.mockRejectedValue(new Error('db down'));
      await expect(service.endCall(CALLER, ringing.id)).resolves.toMatchObject({
        status: CallStatus.CANCELLED,
      });
      expect(published()).toHaveLength(2);
    });

    it('NOT_FOUND for someone outside the call', async () => {
      const ringing = table.put();
      await expectCode(service.endCall('stranger', ringing.id), ChatErrorCode.NOT_FOUND);
    });
  });

  describe('joinCall (CHA-105)', () => {
    it('the caller may join while ringing, either member while ongoing', async () => {
      const ringing = table.put();
      await expect(service.joinCall(CALLER, ringing.id)).resolves.toMatchObject({
        join: { room: ringing.room },
      });
      await expectCode(service.joinCall(CALLEE, ringing.id), ChatErrorCode.NOT_FOUND);
      const ongoing = table.put({ status: CallStatus.ONGOING, answeredAt: TEST_NOW });
      await expect(service.joinCall(CALLEE, ongoing.id)).resolves.toMatchObject({
        join: { room: ongoing.room },
      });
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: CALLEE },
        select: { firstName: true },
      });
    });

    it('a final call cannot be joined', async () => {
      const ended = table.put({ status: CallStatus.ENDED });
      await expectCode(service.joinCall(CALLER, ended.id), ChatErrorCode.NOT_FOUND);
    });

    it('CHA-115: an unreachable pair ends the call and answers NOT_FOUND', async () => {
      const ongoing = table.put({ status: CallStatus.ONGOING, answeredAt: TEST_NOW });
      chats.canAccess.mockResolvedValue(false);
      await expectCode(service.joinCall(CALLER, ongoing.id), ChatErrorCode.NOT_FOUND);
      expect(table.get(ongoing.id).endReason).toBe(CallEndReason.UNAVAILABLE);
    });
  });

  describe('keepAlive (CHA-113)', () => {
    it('refreshes lastAliveAt of an ongoing call', async () => {
      const clock = useFixedClock();
      const ongoing = table.put({ status: CallStatus.ONGOING, answeredAt: TEST_NOW });
      clock.advance(20 * SECOND);
      expect(await service.keepAlive(CALLER, ongoing.id)).toBe(true);
      expect(table.get(ongoing.id).lastAliveAt).toEqual(clock.now());
    });

    it('is false once the call is not ongoing', async () => {
      const ringing = table.put();
      expect(await service.keepAlive(CALLER, ringing.id)).toBe(false);
    });

    it('CHA-115: an unreachable pair ends the call with UNAVAILABLE', async () => {
      const ongoing = table.put({ status: CallStatus.ONGOING, answeredAt: TEST_NOW });
      chats.canAccess.mockResolvedValue(false);
      expect(await service.keepAlive(CALLER, ongoing.id)).toBe(false);
      expect(table.get(ongoing.id)).toMatchObject({
        status: CallStatus.ENDED,
        endReason: CallEndReason.UNAVAILABLE,
      });
    });

    it('NOT_FOUND for someone outside the call', async () => {
      const ongoing = table.put({ status: CallStatus.ONGOING });
      await expectCode(service.keepAlive('stranger', ongoing.id), ChatErrorCode.NOT_FOUND);
    });
  });

  describe('timeouts (CHA-110, CHA-113)', () => {
    it('CHA-110: the ring job turns an unanswered call MISSED and tells notifications (CHA-117)', async () => {
      const ringing = table.put();
      expect(await service.timeout({ callId: ringing.id, kind: 'ring' })).toBe(true);
      expect(table.get(ringing.id).status).toBe(CallStatus.MISSED);
      expect(events.named(CALL_EVENTS.missed)[0]?.payload).toEqual({
        callId: ringing.id,
        conversationId: CONVERSATION,
        callerId: CALLER,
        calleeId: CALLEE,
      });
      expect(published()).toEqual([`${CallEventType.MISSED}>caller`, `${CallEventType.MISSED}>callee`]);
      expect(chats.addCallLog).toHaveBeenCalledWith(
        expect.objectContaining({ status: CallStatus.MISSED, durationS: null }),
      );
    });

    it('CHA-113: the limit job ends an ongoing call with TIME_LIMIT', async () => {
      const ongoing = table.put({ status: CallStatus.ONGOING, answeredAt: TEST_NOW });
      expect(await service.timeout({ callId: ongoing.id, kind: 'limit' })).toBe(true);
      expect(table.get(ongoing.id)).toMatchObject({
        status: CallStatus.ENDED,
        endReason: CallEndReason.TIME_LIMIT,
      });
    });

    it.each([
      ['ring', CallStatus.ONGOING],
      ['ring', CallStatus.DECLINED],
      ['limit', CallStatus.RINGING],
      ['limit', CallStatus.ENDED],
    ] as const)('a %s job on a %s call changes nothing', async (kind, status) => {
      const call = table.put({ status });
      expect(await service.timeout({ callId: call.id, kind })).toBe(false);
      expect(table.get(call.id).status).toBe(status);
      expect(events.emitted).toHaveLength(0);
    });

    it('a job for a deleted call changes nothing', async () => {
      expect(await service.timeout({ callId: 'gone', kind: 'ring' })).toBe(false);
    });
  });

  describe('activeCall and the sweep (CHA-113, CHA-118)', () => {
    it('returns my ringing or ongoing call', async () => {
      const ringing = table.put({ createdAt: new Date() });
      await expect(service.activeCall(CALLEE)).resolves.toMatchObject({ id: ringing.id, outgoing: false });
    });

    it('null when there is none, or the conversation is no longer reachable', async () => {
      expect(await service.activeCall(CALLER)).toBeNull();
      table.put({ createdAt: new Date() });
      chats.canAccess.mockResolvedValue(false);
      expect(await service.activeCall(CALLER)).toBeNull();
    });

    it('CHA-113: a call without keep-alives for 60 s is DROPPED, endedAt = the last keep-alive', async () => {
      const clock = useFixedClock();
      const lastAlive = new Date(clock.now().getTime() + 10 * SECOND);
      const ongoing = table.put({
        status: CallStatus.ONGOING,
        answeredAt: clock.now(),
        lastAliveAt: lastAlive,
      });
      clock.advance(71 * SECOND);
      expect(await service.activeCall(CALLER)).toBeNull();
      expect(table.get(ongoing.id)).toMatchObject({
        status: CallStatus.ENDED,
        endReason: CallEndReason.DROPPED,
        endedAt: lastAlive,
      });
      expect(chats.addCallLog).toHaveBeenCalledWith(expect.objectContaining({ durationS: 10 }));
    });

    it('CHA-113: a live call past 2 h is ended with TIME_LIMIT', async () => {
      const clock = useFixedClock();
      const answeredAt = clock.now();
      clock.advance(2 * 3600 * SECOND + SECOND);
      const ongoing = table.put({ status: CallStatus.ONGOING, answeredAt, lastAliveAt: clock.now() });
      expect(await service.activeCall(CALLER)).toBeNull();
      expect(table.get(ongoing.id).endReason).toBe(CallEndReason.TIME_LIMIT);
    });

    it('a live call within its limits is left alone', async () => {
      const clock = useFixedClock();
      const ongoing = table.put({
        status: CallStatus.ONGOING,
        answeredAt: clock.now(),
        lastAliveAt: clock.now(),
      });
      clock.advance(59 * SECOND);
      await expect(service.activeCall(CALLER)).resolves.toMatchObject({
        id: ongoing.id,
        status: CallStatus.ONGOING,
      });
    });
  });

  describe('callFor (CHA-118)', () => {
    it('the call as a member sees it, null for anyone else', async () => {
      const call = table.put();
      await expect(service.callFor(CALLER, call.id)).resolves.toMatchObject({ outgoing: true });
      await expect(service.callFor(CALLEE, call.id)).resolves.toMatchObject({
        outgoing: false,
        otherUserId: CALLER,
      });
      expect(await service.callFor('stranger', call.id)).toBeNull();
      expect(await service.callFor(CALLER, 'gone')).toBeNull();
    });
  });

  describe('onMatchUnmatched (CHA-115)', () => {
    it('ends the active calls of the match with UNAVAILABLE', async () => {
      const ongoing = table.put({ status: CallStatus.ONGOING, answeredAt: TEST_NOW });
      await service.onMatchUnmatched({ matchId: 'match-1' } as never);
      expect(prisma.callSession.findMany).toHaveBeenCalledWith({
        where: { status: { in: ACTIVE }, conversation: { matchId: 'match-1' } },
      });
      expect(table.get(ongoing.id)).toMatchObject({
        status: CallStatus.ENDED,
        endReason: CallEndReason.UNAVAILABLE,
      });
    });

    it('never throws into the event bus', async () => {
      prisma.callSession.findMany.mockRejectedValue(new Error('db down'));
      await expect(service.onMatchUnmatched({ matchId: 'match-1' } as never)).resolves.toBeUndefined();
    });
  });

  it('toCall: durationS only for an ended, answered call', () => {
    const answeredAt = TEST_NOW;
    const endedAt = new Date(TEST_NOW.getTime() + 61_400);
    expect(
      toCall(buildCallSession({ status: CallStatus.ENDED, answeredAt, endedAt }), CALLER).durationS,
    ).toBe(61);
    expect(toCall(buildCallSession({ status: CallStatus.MISSED, endedAt }), CALLER).durationS).toBeNull();
  });
});
