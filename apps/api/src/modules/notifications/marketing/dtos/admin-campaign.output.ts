import { Field, ObjectType } from '@nestjs/graphql';
import { AdminCampaign } from './marketing.dto';

@ObjectType()
export class AdminCampaignOutput {
  @Field(() => AdminCampaign) campaign: AdminCampaign;
}
