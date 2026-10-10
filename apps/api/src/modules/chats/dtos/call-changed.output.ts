import { Field, ID, ObjectType } from '@nestjs/graphql';
import { CallEventType } from '../calls.constants';
import { Call, VideoCallSettings } from './call.dto';

/** CHA-118. `call` is null on `SETTINGS_CHANGED` and when the call is no longer visible. */
@ObjectType()
export class CallChangedOutput {
  @Field(() => CallEventType) type: CallEventType;
  @Field(() => ID) conversationId: string;
  @Field(() => Call, { nullable: true }) call: Call | null;
  /** Set on `SETTINGS_CHANGED`. */
  @Field(() => VideoCallSettings, { nullable: true }) videoCalls: VideoCallSettings | null;
}
