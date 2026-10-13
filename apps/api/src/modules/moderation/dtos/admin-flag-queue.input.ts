import { Field, InputType, Int } from '@nestjs/graphql';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { UserFlagType } from '@modules/safety/safety.constants';
import { MODERATION_RULES } from '../moderation.constants';

@InputType()
export class AdminFlagQueueInput {
  @Field(() => UserFlagType, { nullable: true })
  @IsOptional()
  @IsEnum(UserFlagType)
  type?: UserFlagType;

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
