import { Field, InputType } from '@nestjs/graphql';
import { IsEnum } from 'class-validator';
import { CampaignSegment } from '../marketing.constants';

@InputType()
export class AdminCampaignAudienceInput {
  @Field(() => CampaignSegment) @IsEnum(CampaignSegment) segment: CampaignSegment;
}
