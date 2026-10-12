import { Field, ObjectType } from '@nestjs/graphql';
import { AdminCampaign } from './marketing.dto';

@ObjectType()
export class AdminCancelCampaignOutput {
  @Field(() => AdminCampaign) campaign: AdminCampaign;
}
