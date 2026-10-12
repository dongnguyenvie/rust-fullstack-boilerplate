import { Field, ObjectType } from '@nestjs/graphql';
import { AdminCampaign } from './marketing.dto';

@ObjectType()
export class AdminCreateCampaignOutput {
  @Field(() => AdminCampaign) campaign: AdminCampaign;
}
