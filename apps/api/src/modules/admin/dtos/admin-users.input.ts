import { Field, InputType, Int } from '@nestjs/graphql';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { MemberStatus, SubscriptionTier } from '@repo/core';
import { ADMIN_MAX_PAGE_SIZE, ADMIN_USERS_PAGE_SIZE } from '../admin.constants';

@InputType()
export class AdminUsersInput {
  /** Member id, report id, first name (prefix), email or Google/Apple subject (the last two need user:read_private). */
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(254)
  query?: string;

  @Field(() => MemberStatus, { nullable: true })
  @IsOptional()
  @IsIn(Object.values(MemberStatus))
  status?: MemberStatus;

  @Field(() => SubscriptionTier, { nullable: true })
  @IsOptional()
  @IsIn(Object.values(SubscriptionTier))
  tier?: SubscriptionTier;

  /** Has an unresolved automatic flag. */
  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  flagged?: boolean;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  hasOpenReport?: boolean;

  @Field(() => Int, { defaultValue: ADMIN_USERS_PAGE_SIZE })
  @IsInt()
  @Min(1)
  @Max(ADMIN_MAX_PAGE_SIZE)
  first: number = ADMIN_USERS_PAGE_SIZE;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  after?: string;
}
