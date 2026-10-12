import { Field, Int, ObjectType } from '@nestjs/graphql';

/** MKT-8: members the segment would reach right now. */
@ObjectType()
export class AdminCampaignAudienceOutput {
  @Field(() => Int) count: number;
}
