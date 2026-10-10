import { Args, Mutation, Parent, Query, ResolveField, Resolver, Subscription } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PubSubService } from '@core/graphql/pubsub.service';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { ProfilesService } from '@modules/profiles';
import { PublicProfile } from '@modules/profiles/dtos/profile.dto';
import { CallEventType } from './calls.constants';
import { CALL_TOPICS, type CallEventPayload } from './chats.events';
import { Call } from './dtos/call.dto';
import { ActiveCallOutput } from './dtos/active-call.output';
import { AnswerCallInput } from './dtos/answer-call.input';
import { AnswerCallOutput } from './dtos/answer-call.output';
import { CallChangedOutput } from './dtos/call-changed.output';
import { DeclineCallInput } from './dtos/decline-call.input';
import { DeclineCallOutput } from './dtos/decline-call.output';
import { EndCallInput } from './dtos/end-call.input';
import { EndCallOutput } from './dtos/end-call.output';
import { JoinCallInput } from './dtos/join-call.input';
import { JoinCallOutput } from './dtos/join-call.output';
import { KeepCallAliveInput } from './dtos/keep-call-alive.input';
import { KeepCallAliveOutput } from './dtos/keep-call-alive.output';
import { SetVideoCallsInput } from './dtos/set-video-calls.input';
import { SetVideoCallsOutput } from './dtos/set-video-calls.output';
import { StartCallInput } from './dtos/start-call.input';
import { StartCallOutput } from './dtos/start-call.output';
import { CallsService } from './services/calls.service';

type SocketContext = { req?: { user?: { id?: string } } };

/** Video calls (chat.md Video call, CHA-100..120). */
@Resolver(() => Call)
export class ChatsCallsResolver {
  constructor(
    private readonly calls: CallsService,
    private readonly profiles: ProfilesService,
    private readonly pubsub: PubSubService,
  ) {}

  /** CHA-100..102: my video call switch in one conversation. */
  @MemberGuard()
  @Mutation(() => SetVideoCallsOutput)
  async setVideoCalls(@CurrentUser() user: MemberPrincipal, @Args('input') input: SetVideoCallsInput) {
    return { videoCalls: await this.calls.setVideoCalls(user.id, input.conversationId, input.enabled) };
  }

  /** CHA-109: rings the other member; returns the caller's join. */
  @MemberGuard()
  @Mutation(() => StartCallOutput)
  async startCall(@CurrentUser() user: MemberPrincipal, @Args('input') input: StartCallInput) {
    return { call: await this.calls.startCall(user.id, input.conversationId) };
  }

  /** CHA-111: returns the callee's join while ringing; unchanged otherwise. */
  @MemberGuard()
  @Mutation(() => AnswerCallOutput)
  async answerCall(@CurrentUser() user: MemberPrincipal, @Args('input') input: AnswerCallInput) {
    return { call: await this.calls.answerCall(user.id, input.callId) };
  }

  /** CHA-111. */
  @MemberGuard()
  @Mutation(() => DeclineCallOutput)
  async declineCall(@CurrentUser() user: MemberPrincipal, @Args('input') input: DeclineCallInput) {
    return { call: await this.calls.declineCall(user.id, input.callId) };
  }

  /** CHA-112. */
  @MemberGuard()
  @Mutation(() => EndCallOutput)
  async endCall(@CurrentUser() user: MemberPrincipal, @Args('input') input: EndCallInput) {
    return { call: await this.calls.endCall(user.id, input.callId) };
  }

  /** A fresh provider token, e.g. after the app restarted mid-call. */
  @MemberGuard()
  @Mutation(() => JoinCallOutput)
  async joinCall(@CurrentUser() user: MemberPrincipal, @Args('input') input: JoinCallInput) {
    return { call: await this.calls.joinCall(user.id, input.callId) };
  }

  /** CHA-113: every 20 s while ongoing. */
  @MemberGuard()
  @Mutation(() => KeepCallAliveOutput)
  async keepCallAlive(@CurrentUser() user: MemberPrincipal, @Args('input') input: KeepCallAliveInput) {
    return { ok: await this.calls.keepAlive(user.id, input.callId) };
  }

  /** CHA-118: my ringing or ongoing call (app start, push tap, foreground). */
  @MemberGuard()
  @Query(() => ActiveCallOutput)
  async activeCall(@CurrentUser() user: MemberPrincipal) {
    return { call: await this.calls.activeCall(user.id) };
  }

  /** CHA-118: my call events and switch changes, on every signed-in client. */
  @MemberGuard()
  @Subscription(() => CallChangedOutput, {
    filter: (payload: CallEventPayload, _variables: unknown, context: SocketContext) =>
      !!context?.req?.user?.id && payload?.recipientId === context.req.user.id,
    async resolve(this: ChatsCallsResolver, payload: CallEventPayload): Promise<CallChangedOutput> {
      const settings = payload.type === CallEventType.SETTINGS_CHANGED;
      return {
        type: payload.type,
        conversationId: payload.conversationId,
        call: payload.callId ? await this.calls.callFor(payload.recipientId, payload.callId) : null,
        videoCalls: settings ? await this.calls.settings(payload.recipientId, payload.conversationId) : null,
      };
    },
  })
  callChanged() {
    return this.pubsub.asyncIterator(CALL_TOPICS.events);
  }

  /** The other member's public profile; null while they are not visible. */
  @ResolveField(() => PublicProfile, { nullable: true })
  async other(@Parent() call: Call): Promise<PublicProfile | null> {
    const viewerId = call.outgoing ? call.callerId : call.calleeId;
    return (await this.profiles.publicProfiles(viewerId, [call.otherUserId])).get(call.otherUserId) ?? null;
  }
}
