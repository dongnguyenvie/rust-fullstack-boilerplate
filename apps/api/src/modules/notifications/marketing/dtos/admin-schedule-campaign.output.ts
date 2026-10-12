import { Field, ObjectType } from '@nestjs/graphql';
import { AdminCampaign } from './marketing.dto';

@ObjectType()
export class AdminScheduleCampaignOutput {
  @Field(() => AdminCampaign) campaign: AdminCampaign;
}
