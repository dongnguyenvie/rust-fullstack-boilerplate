import { Field, ObjectType } from '@nestjs/graphql';
import { VideoCallSettings } from './call.dto';

@ObjectType()
export class SetVideoCallsOutput {
  @Field(() => VideoCallSettings) videoCalls: VideoCallSettings;
}
