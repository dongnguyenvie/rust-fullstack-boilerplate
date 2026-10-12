import { Field, ObjectType } from '@nestjs/graphql';
import { ModerationNotice } from './moderation.dto';

@ObjectType()
export class MyModerationNoticesOutput {
  @Field(() => [ModerationNotice])
  notices: ModerationNotice[];
}
