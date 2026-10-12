import { Field, ObjectType } from '@nestjs/graphql';
import { QueueClaim } from './moderation.dto';

@ObjectType()
export class AdminClaimQueueItemOutput {
  @Field(() => QueueClaim)
  claim: QueueClaim;
}
