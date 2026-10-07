import { ParseUUIDPipe } from '@nestjs/common';
import { Args, ID, Mutation, Parent, Query, ResolveField, Resolver, Subscription } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PubSubService } from '@core/graphql/pubsub.service';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { ProfilesService } from '@modules/profiles';
import { PublicProfile } from '@modules/profiles/dtos/profile.dto';
import { CallEventType } from './calls.constants';
import { CALL_TOPICS, type CallEventPayload } from './chats.events';
import { Call, CallEvent, VideoCallSettings } from './dtos/call.dto';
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
  @Mutation(() => VideoCallSettings)
  setVideoCalls(
    @CurrentUser() user: MemberPrincipal,
    @Args('conversationId', { type: () => ID }, ParseUUIDPipe) conversationId: string,
    @Args('enabled') enabled: boolean,
  ) {
    return this.calls.setVideoCalls(user.id, conversationId, enabled);
  }

  /** CHA-109: rings the other member; returns the caller's join. */
  @MemberGuard()
  @Mutation(() => Call)
  startCall(
    @CurrentUser() user: MemberPrincipal,
    @Args('conversationId', { type: () => ID }, ParseUUIDPipe) conversationId: string,
  ) {
    return this.calls.startCall(user.id, conversationId);
  }

  /** CHA-111: returns the callee's join while ringing; unchanged otherwise. */
  @MemberGuard()
  @Mutation(() => Call)
  answerCall(
    @CurrentUser() user: MemberPrincipal,
    @Args('callId', { type: () => ID }, ParseUUIDPipe) callId: string,
  ) {
    return this.calls.answerCall(user.id, callId);
  }

  /** CHA-111. */
  @MemberGuard()
  @Mutation(() => Call)
  declineCall(
    @CurrentUser() user: MemberPrincipal,
    @Args('callId', { type: () => ID }, ParseUUIDPipe) callId: string,
  ) {
    return this.calls.declineCall(user.id, callId);
  }

  /** CHA-112. */
  @MemberGuard()
  @Mutation(() => Call)
  endCall(
    @CurrentUser() user: MemberPrincipal,
    @Args('callId', { type: () => ID }, ParseUUIDPipe) callId: string,
  ) {
    return this.calls.endCall(user.id, callId);
  }

  /** A fresh provider token, e.g. after the app restarted mid-call. */
  @MemberGuard()
  @Mutation(() => Call)
  joinCall(
    @CurrentUser() user: MemberPrincipal,
    @Args('callId', { type: () => ID }, ParseUUIDPipe) callId: string,
  ) {
    return this.calls.joinCall(user.id, callId);
  }

  /** CHA-113: every 20 s while ongoing. */
  @MemberGuard()
  @Mutation(() => Boolean)
  keepCallAlive(
    @CurrentUser() user: MemberPrincipal,
    @Args('callId', { type: () => ID }, ParseUUIDPipe) callId: string,
  ) {
    return this.calls.keepAlive(user.id, callId);
  }

  /** CHA-118: my ringing or ongoing call (app start, push tap, foreground). */
  @MemberGuard()
  @Query(() => Call, { nullable: true })
  activeCall(@CurrentUser() user: MemberPrincipal) {
    return this.calls.activeCall(user.id);
  }

  /** CHA-118: my call events and switch changes, on every signed-in client. */
  @MemberGuard()
  @Subscription(() => CallEvent, {
    filter: (payload: CallEventPayload, _variables: unknown, context: SocketContext) =>
      !!context?.req?.user?.id && payload?.recipientId === context.req.user.id,
    async resolve(this: ChatsCallsResolver, payload: CallEventPayload): Promise<CallEvent> {
      const settings = payload.type === CallEventType.SETTINGS_CHANGED;
      return {
        type: payload.type,
        conversationId: payload.conversationId,
        call: payload.callId ? await this.calls.callFor(payload.recipientId, payload.callId) : null,
        videoCalls: settings ? await this.calls.settings(payload.recipientId, payload.conversationId) : null,
      };
    },
  })
  callEvents() {
    return this.pubsub.asyncIterator(CALL_TOPICS.events);
  }

  /** The other member's public profile; null while they are not visible. */
  @ResolveField(() => PublicProfile, { nullable: true })
  async other(@Parent() call: Call): Promise<PublicProfile | null> {
    const viewerId = call.outgoing ? call.callerId : call.calleeId;
    return (await this.profiles.publicProfiles(viewerId, [call.otherUserId])).get(call.otherUserId) ?? null;
  }
}
