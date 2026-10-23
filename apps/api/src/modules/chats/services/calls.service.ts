import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { Queue } from 'bullmq';
import { ChatErrorCode, CallEndReason, CallEventType, CallStatus } from '@repo/core';
import type { CallSession, Prisma } from '@core/prisma/generated';
import { PubSubService } from '@core/graphql/pubsub.service';
import { PrismaService } from '@core/prisma/prisma.service';
import { jobId } from '@queue/core';
import { type CallTimeoutJob, CHATS_JOBS, CHATS_QUEUE, type ChatsJob } from '../jobs/chats.jobs';
import { MATCH_EVENTS, type MatchUnmatchedEvent } from '@modules/matches';
import { ACTIVE_CALL_STATUSES, CALL_LIMITS } from '../calls.constants';
import { CALL_EVENTS, CALL_TOPICS, type CallEventPayload, type CallRingingEvent } from '../chats.events';
import type { Call, CallJoin, VideoCallSettings } from '../dtos/call.dto';
import { ChatError } from '../chats.errors';
import { roomName, VIDEO_PROVIDER, type VideoProvider } from '../providers/video.provider';
import { ChatAccessService } from './chat-access.service';
import { ChatLimitsService } from './chat-limits.service';
import { ChatMessagesService } from './chat-messages.service';
import { videoCallSettings } from '../utils/chats.util';

/** The event each final status is announced with. */
const FINAL_EVENT: Record<string, CallEventType> = {
  [CallStatus.ENDED]: CallEventType.ENDED,
  [CallStatus.DECLINED]: CallEventType.DECLINED,
  [CallStatus.CANCELLED]: CallEventType.CANCELLED,
  [CallStatus.MISSED]: CallEventType.MISSED,
};

/**
 * Video calls between the two members of a conversation (chat.md Video call,
 * CHA-100..120): the per-member switch, the call lifecycle, ringing and
 * liveness timeouts, the call log and the `callChanged` fan-out. Media goes
 * through the `VideoProvider`; this service only names rooms and mints tokens.
 *
 * Reachability is the chat's (CHA-29) through `ChatAccessService.access`, so a
 * blocked, unmatched or suspended pair cannot call and anything else is
 * `NOT_FOUND`.
 */
@Injectable()
export class CallsService {
  private readonly logger = new Logger(CallsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly chatAccess: ChatAccessService,
    private readonly chatMessages: ChatMessagesService,
    private readonly limits: ChatLimitsService,
    private readonly pubsub: PubSubService,
    private readonly events: EventEmitter2,
    @Inject(VIDEO_PROVIDER) private readonly video: VideoProvider,
    @InjectQueue(CHATS_QUEUE) private readonly queue: Queue<ChatsJob>,
  ) {}

  // ---- Opt-in (CHA-100..103) ----

  async setVideoCalls(userId: string, conversationId: string, enabled: boolean): Promise<VideoCallSettings> {
    const access = await this.chatAccess.access(userId, conversationId);
    await this.prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { videoCallsEnabled: enabled },
    });
    if (!enabled) {
      const active = await this.prisma.callSession.findMany({
        where: { conversationId, status: { in: ACTIVE_CALL_STATUSES } },
      });
      for (const call of active) await this.finish(call, CallStatus.ENDED, CallEndReason.LOCKED);
    }
    await this.publish([userId, access.other.userId], CallEventType.SETTINGS_CHANGED, conversationId, null);
    return videoCallSettings({ videoCallsEnabled: enabled }, access.other);
  }

  /** CHA-101 for one member, read again when a `SETTINGS_CHANGED` event is delivered. */
  async settings(userId: string, conversationId: string): Promise<VideoCallSettings | null> {
    const members = await this.prisma.conversationMember.findMany({ where: { conversationId } });
    const me = members.find((m) => m.userId === userId);
    const other = members.find((m) => m.userId !== userId);
    return me && other ? videoCallSettings(me, other) : null;
  }

  // ---- Lifecycle (CHA-108..113) ----

  /** CHA-109. */
  async startCall(userId: string, conversationId: string): Promise<Call> {
    const access = await this.chatAccess.access(userId, conversationId);
    if (!access.me.videoCallsEnabled || !access.other.videoCallsEnabled)
      throw new ChatError(ChatErrorCode.CALLS_LOCKED);
    const calleeId = access.other.userId;
    await this.sweep([userId, calleeId]);
    await this.limits.consumeCallStart(userId, conversationId);

    const call = await this.prisma.$transaction(async (tx) => {
      // One active call per member (CHA-109): both members are locked in id order, so two crossing starts serialize.
      for (const id of [userId, calleeId].sort())
        await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', `call:${id}`);
      const busy = await tx.callSession.count({
        where: {
          status: { in: ACTIVE_CALL_STATUSES },
          OR: [{ callerId: { in: [userId, calleeId] } }, { calleeId: { in: [userId, calleeId] } }],
        },
      });
      if (busy) throw new ChatError(ChatErrorCode.CALL_BUSY);
      const id = crypto.randomUUID();
      return tx.callSession.create({
        data: {
          id,
          conversationId,
          callerId: userId,
          calleeId,
          status: CallStatus.RINGING,
          provider: this.video.name,
          room: roomName(id),
        },
      });
    });

    await this.video.createRoom(call.room);
    await this.schedule({ callId: call.id, kind: 'ring' }, CALL_LIMITS.ringMs);
    const ringing: CallRingingEvent = { callId: call.id, conversationId, callerId: userId, calleeId };
    this.events.emit(CALL_EVENTS.ringing, ringing);
    await this.publish([userId, calleeId], CallEventType.RINGING, conversationId, call.id);
    return { ...toCall(call, userId), join: await this.join(call, userId) };
  }

  /** CHA-111: the first device to answer wins; a call no longer ringing comes back unchanged. */
  async answerCall(userId: string, callId: string): Promise<Call> {
    const call = await this.participantCall(userId, callId, 'callee');
    if (call.status !== CallStatus.RINGING) return toCall(call, userId);
    await this.assertReachable(call, userId);

    const now = new Date();
    const moved = await this.prisma.callSession.updateMany({
      where: { id: callId, status: CallStatus.RINGING },
      data: { status: CallStatus.ONGOING, answeredAt: now, lastAliveAt: now },
    });
    const current = await this.prisma.callSession.findUniqueOrThrow({ where: { id: callId } });
    if (!moved.count) return toCall(current, userId);

    await this.schedule({ callId, kind: 'limit' }, CALL_LIMITS.maxDurationMs);
    await this.publish([call.callerId, call.calleeId], CallEventType.ACCEPTED, call.conversationId, callId);
    return { ...toCall(current, userId), join: await this.join(current, userId) };
  }

  /** CHA-111. */
  async declineCall(userId: string, callId: string): Promise<Call> {
    const call = await this.participantCall(userId, callId, 'callee');
    if (call.status !== CallStatus.RINGING) return toCall(call, userId);
    return toCall(await this.finish(call, CallStatus.DECLINED, null), userId);
  }

  /** CHA-112: cancel, decline or hang up, depending on who and when. */
  async endCall(userId: string, callId: string): Promise<Call> {
    const call = await this.participantCall(userId, callId, 'either');
    if (call.status === CallStatus.RINGING) {
      const status = call.callerId === userId ? CallStatus.CANCELLED : CallStatus.DECLINED;
      return toCall(await this.finish(call, status, null), userId);
    }
    if (call.status === CallStatus.ONGOING)
      return toCall(await this.finish(call, CallStatus.ENDED, null), userId);
    return toCall(call, userId);
  }

  /** A fresh join: the caller while ringing, either member while ongoing. */
  async joinCall(userId: string, callId: string): Promise<Call> {
    const call = await this.participantCall(userId, callId, 'either');
    const allowed =
      call.status === CallStatus.ONGOING || (call.status === CallStatus.RINGING && call.callerId === userId);
    if (!allowed) throw new ChatError(ChatErrorCode.NOT_FOUND);
    await this.assertReachable(call, userId);
    return { ...toCall(call, userId), join: await this.join(call, userId) };
  }

  /** CHA-113: `false` once the call is final; an unreachable pair (CHA-115) ends it here. */
  async keepAlive(userId: string, callId: string): Promise<boolean> {
    const call = await this.participantCall(userId, callId, 'either');
    if (call.status !== CallStatus.ONGOING) return false;
    if (!(await this.chatAccess.canAccess(userId, call.conversationId))) {
      await this.finish(call, CallStatus.ENDED, CallEndReason.UNAVAILABLE);
      return false;
    }
    const { count } = await this.prisma.callSession.updateMany({
      where: { id: callId, status: CallStatus.ONGOING },
      data: { lastAliveAt: new Date() },
    });
    return count > 0;
  }

  /** The member's ringing or ongoing call, after the stale ones are settled. */
  async activeCall(userId: string): Promise<Call | null> {
    await this.sweep([userId]);
    const call = await this.prisma.callSession.findFirst({
      where: { status: { in: ACTIVE_CALL_STATUSES }, OR: [{ callerId: userId }, { calleeId: userId }] },
      orderBy: { createdAt: 'desc' },
    });
    if (!call || !(await this.chatAccess.canAccess(userId, call.conversationId))) return null;
    return toCall(call, userId);
  }

  /** For `callChanged` delivery: the call as this member sees it, null when they are not in it. */
  async callFor(userId: string, callId: string): Promise<Call | null> {
    const call = await this.prisma.callSession.findUnique({ where: { id: callId } });
    if (!call || (call.callerId !== userId && call.calleeId !== userId)) return null;
    return toCall(call, userId);
  }

  /** `chats.call-timeout` (CHA-110, CHA-113). Returns whether it changed the call. */
  async timeout({ callId, kind }: CallTimeoutJob): Promise<boolean> {
    const call = await this.prisma.callSession.findUnique({ where: { id: callId } });
    if (!call) return false;
    if (kind === 'ring' && call.status === CallStatus.RINGING) {
      await this.finish(call, CallStatus.MISSED, null);
      return true;
    }
    if (kind === 'limit' && call.status === CallStatus.ONGOING) {
      await this.finish(call, CallStatus.ENDED, CallEndReason.TIME_LIMIT);
      return true;
    }
    return false;
  }

  /** CHA-115: unmatch, block, report, ban and deletion all end the match; its call ends with it. */
  @OnEvent(MATCH_EVENTS.unmatched)
  async onMatchUnmatched({ matchId }: MatchUnmatchedEvent): Promise<void> {
    try {
      const calls = await this.prisma.callSession.findMany({
        where: { status: { in: ACTIVE_CALL_STATUSES }, conversation: { matchId } },
      });
      for (const call of calls) await this.finish(call, CallStatus.ENDED, CallEndReason.UNAVAILABLE);
    } catch (error) {
      this.logger.error(`Ending the calls of match ${matchId} failed: ${(error as Error).message}`);
    }
  }

  // ---- Internals ----

  /**
   * Moves an active call to a final status once (a conditional update, so a
   * racing timeout or hang-up does nothing), then closes the room, writes the
   * call log (CHA-114) and tells both members.
   */
  private async finish(
    call: CallSession,
    status: CallStatus,
    reason: CallEndReason | null,
    endedAt = new Date(),
  ): Promise<CallSession> {
    const durationS =
      status === CallStatus.ENDED && call.answeredAt
        ? Math.max(0, Math.round((endedAt.getTime() - call.answeredAt.getTime()) / 1000))
        : null;
    const data: Prisma.CallSessionUpdateManyMutationInput = { status, endReason: reason, endedAt };
    const { count } = await this.prisma.callSession.updateMany({
      where: { id: call.id, status: { in: ACTIVE_CALL_STATUSES } },
      data,
    });
    const current = await this.prisma.callSession.findUniqueOrThrow({ where: { id: call.id } });
    if (!count) return current;

    await this.video.closeRoom(call.room);
    try {
      await this.chatMessages.addCallLog({ ...current, durationS });
    } catch (error) {
      this.logger.error(`Call log for ${call.id} failed: ${(error as Error).message}`);
    }
    if (status === CallStatus.MISSED) {
      const missed: CallRingingEvent = {
        callId: call.id,
        conversationId: call.conversationId,
        callerId: call.callerId,
        calleeId: call.calleeId,
      };
      this.events.emit(CALL_EVENTS.missed, missed);
    }
    await this.publish([call.callerId, call.calleeId], FINAL_EVENT[status]!, call.conversationId, call.id);
    return current;
  }

  /**
   * CHA-110, CHA-113: settles the members' calls that outlived their ring,
   * their keep-alives or the time limit, in case a job was lost.
   */
  private async sweep(userIds: string[]): Promise<void> {
    const calls = await this.prisma.callSession.findMany({
      where: {
        status: { in: ACTIVE_CALL_STATUSES },
        OR: [{ callerId: { in: userIds } }, { calleeId: { in: userIds } }],
      },
    });
    const now = Date.now();
    for (const call of calls) {
      if (call.status === CallStatus.RINGING && now - call.createdAt.getTime() > CALL_LIMITS.ringMs) {
        await this.finish(call, CallStatus.MISSED, null);
        continue;
      }
      if (call.status !== CallStatus.ONGOING) continue;
      const alive = (call.lastAliveAt ?? call.answeredAt ?? call.createdAt).getTime();
      if (now - alive > CALL_LIMITS.staleMs)
        await this.finish(call, CallStatus.ENDED, CallEndReason.DROPPED, new Date(alive));
      else if (call.answeredAt && now - call.answeredAt.getTime() > CALL_LIMITS.maxDurationMs) {
        await this.finish(call, CallStatus.ENDED, CallEndReason.TIME_LIMIT);
      }
    }
  }

  /** The call if the member is in it (as `role`), else `NOT_FOUND`. */
  private async participantCall(
    userId: string,
    callId: string,
    role: 'callee' | 'either',
  ): Promise<CallSession> {
    const call = await this.prisma.callSession.findUnique({ where: { id: callId } });
    const inIt = call && (call.calleeId === userId || (role === 'either' && call.callerId === userId));
    if (!call || !inIt) throw new ChatError(ChatErrorCode.NOT_FOUND);
    return call;
  }

  /** CHA-115: an unreachable pair ends the call and the caller gets `NOT_FOUND`. */
  private async assertReachable(call: CallSession, userId: string): Promise<void> {
    if (await this.chatAccess.canAccess(userId, call.conversationId)) return;
    await this.finish(call, CallStatus.ENDED, CallEndReason.UNAVAILABLE);
    throw new ChatError(ChatErrorCode.NOT_FOUND);
  }

  private async join(call: CallSession, userId: string): Promise<CallJoin> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { firstName: true } });
    return this.video.join(call.room, userId, user?.firstName ?? '');
  }

  private async schedule(job: CallTimeoutJob, delay: number): Promise<void> {
    try {
      await this.queue.add(CHATS_JOBS.callTimeout, job, {
        jobId: jobId(CHATS_JOBS.callTimeout, job.callId, job.kind),
        delay,
      });
    } catch (error) {
      // The sweep on the next start or read settles the call instead.
      this.logger.warn(
        `Scheduling the ${job.kind} timeout of ${job.callId} failed: ${(error as Error).message}`,
      );
    }
  }

  private async publish(
    userIds: string[],
    type: CallEventType,
    conversationId: string,
    callId: string | null,
  ): Promise<void> {
    await Promise.all(
      userIds.map((recipientId) =>
        this.pubsub.publish<CallEventPayload>(CALL_TOPICS.events, {
          recipientId,
          type,
          conversationId,
          callId,
        }),
      ),
    );
  }
}

export function toCall(call: CallSession, viewerId: string): Call {
  const durationS =
    call.status === CallStatus.ENDED && call.answeredAt && call.endedAt
      ? Math.max(0, Math.round((call.endedAt.getTime() - call.answeredAt.getTime()) / 1000))
      : null;
  return {
    id: call.id,
    conversationId: call.conversationId,
    callerId: call.callerId,
    calleeId: call.calleeId,
    status: call.status as CallStatus,
    endReason: (call.endReason as CallEndReason | null) ?? null,
    outgoing: call.callerId === viewerId,
    createdAt: call.createdAt,
    answeredAt: call.answeredAt,
    endedAt: call.endedAt,
    durationS,
    join: null,
    otherUserId: call.callerId === viewerId ? call.calleeId : call.callerId,
  };
}
