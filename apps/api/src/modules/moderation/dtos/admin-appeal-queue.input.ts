import { Field, InputType, Int } from '@nestjs/graphql';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { AppealStatus, MODERATION_RULES } from '../moderation.constants';

@InputType()
export class AdminAppealQueueInput {
  @Field(() => AppealStatus, { nullable: true })
  @IsOptional()
  @IsEnum(AppealStatus)
  status?: AppealStatus;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MODERATION_RULES.pageSizeMax)
  first?: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  after?: string;
}
