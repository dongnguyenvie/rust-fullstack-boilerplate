import { Field, ID, InputType } from '@nestjs/graphql';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { MODERATION_RULES } from '../moderation.constants';
import { ModerationDecision } from '@repo/core';

@InputType()
export class AdminReviewVerificationInput {
  @Field(() => ID) @IsUUID() requestId: string;
  @Field(() => ModerationDecision) @IsEnum(ModerationDecision) decision: ModerationDecision;
  /** Required for `REJECT`: one of the MOD-65 reason keys. */
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(MODERATION_RULES.reasonMax)
  reason?: string;
}
