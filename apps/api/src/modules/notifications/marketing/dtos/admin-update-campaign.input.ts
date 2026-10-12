import { Field, ID, InputType } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';
import { AdminCreateCampaignInput } from './admin-create-campaign.input';

/** MKT-7: the whole content is sent again; only a draft can change. */
@InputType()
export class AdminUpdateCampaignInput extends AdminCreateCampaignInput {
  @Field(() => ID) @IsUUID() id: string;
}
