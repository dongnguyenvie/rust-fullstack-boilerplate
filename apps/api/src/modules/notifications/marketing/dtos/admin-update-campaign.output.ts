import { Field, ObjectType } from '@nestjs/graphql';
import { AdminCampaign } from './marketing.dto';

@ObjectType()
export class AdminUpdateCampaignOutput {
  @Field(() => AdminCampaign) campaign: AdminCampaign;
}
