import { Field, ObjectType } from '@nestjs/graphql';
import { ModerationQueueCounts } from './moderation.dto';

@ObjectType()
export class AdminModerationQueueCountsOutput {
  @Field(() => ModerationQueueCounts)
  counts: ModerationQueueCounts;
}
