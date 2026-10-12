import { Field, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';
import { AdminCampaign } from './marketing.dto';

@ObjectType()
export class AdminCampaignsOutput {
  @Field(() => [AdminCampaign]) data: AdminCampaign[];
  @Field(() => PageInfo) pageInfo: PageInfo;
}
