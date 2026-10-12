import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class AdminTestSendCampaignOutput {
  @Field() ok: boolean;
}
