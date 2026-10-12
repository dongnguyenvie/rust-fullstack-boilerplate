import { Field, InputType, Int } from '@nestjs/graphql';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { MARKETING_LIMITS } from '../marketing.constants';

@InputType()
export class AdminCampaignsInput {
  @Field(() => Int, { defaultValue: MARKETING_LIMITS.pageSize })
  @IsInt()
  @Min(1)
  @Max(MARKETING_LIMITS.maxPageSize)
  first: number = MARKETING_LIMITS.pageSize;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  after?: string;
}
