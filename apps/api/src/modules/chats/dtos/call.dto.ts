import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import { CallEndReason, CallEventType, CallStatus } from '../calls.constants';

/** CHA-101: the two video call switches of a conversation. */
@ObjectType()
export class VideoCallSettings {
  @Field() mine: boolean;
  @Field() theirs: boolean;
  /** Both on: the call button shows (CHA-100). */
  @Field() unlocked: boolean;
}

/** CHA-104, CHA-105: what a client needs to connect to the provider room. */
@ObjectType()
export class CallJoin {
  /** `livekit` or `stub` (CHA-106). */
  @Field() provider: string;
  /** Provider server URL; null for the stub. */
  @Field(() => String, { nullable: true }) url: string | null;
  @Field() token: string;
  @Field() room: string;
  @Field(() => Date) expiresAt: Date;
}

@ObjectType()
export class Call {
  @Field(() => ID) id: string;
  @Field(() => ID) conversationId: string;
  @Field(() => ID) callerId: string;
  @Field(() => ID) calleeId: string;
  @Field(() => CallStatus) status: CallStatus;
  @Field(() => CallEndReason, { nullable: true }) endReason: CallEndReason | null;
  /** True when the viewer is the caller. */
  @Field() outgoing: boolean;
  @Field(() => Date) createdAt: Date;
  @Field(() => Date, { nullable: true }) answeredAt: Date | null;
  @Field(() => Date, { nullable: true }) endedAt: Date | null;
  /** Talk time of an `ENDED` call that was answered. */
  @Field(() => Int, { nullable: true }) durationS: number | null;
  /** Only on `startCall`, `answerCall` and `joinCall` responses. */
  @Field(() => CallJoin, { nullable: true }) join: CallJoin | null;

  // `Call.other` (the other member's public profile) is resolved from this; not exposed.
  otherUserId: string;
}

/** CHA-114: the call a `CALL` message logs. */
@ObjectType()
export class CallLog {
  @Field(() => ID) id: string;
  @Field(() => CallStatus) status: CallStatus;
  @Field(() => Int, { nullable: true }) durationS: number | null;
}

/** CHA-118. `call` is null on `SETTINGS_CHANGED` and when the call is no longer visible. */
@ObjectType()
export class CallEvent {
  @Field(() => CallEventType) type: CallEventType;
  @Field(() => ID) conversationId: string;
  @Field(() => Call, { nullable: true }) call: Call | null;
  /** Set on `SETTINGS_CHANGED`. */
  @Field(() => VideoCallSettings, { nullable: true }) videoCalls: VideoCallSettings | null;
}
