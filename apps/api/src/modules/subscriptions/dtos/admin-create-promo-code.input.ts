import { Field, InputType, Int } from '@nestjs/graphql';
import { IsDate, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { SubscriptionTier } from '@repo/core';

/** SUB-28. */
@InputType()
export class AdminCreatePromoCodeInput {
  @Field() @IsString() @Matches(/^[A-Za-z0-9]{4,32}$/) code: string;
  @Field(() => SubscriptionTier)
  @IsIn([SubscriptionTier.PLUS, SubscriptionTier.GOLD, SubscriptionTier.PLATINUM])
  plan: SubscriptionTier;
  @Field(() => Int) @IsInt() @Min(1) @Max(365) durationDays: number;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsInt() @Min(1) maxRedemptions?: number;
  @Field(() => Date, { nullable: true }) @IsOptional() @IsDate() expiresAt?: Date;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(200) note?: string;
}
