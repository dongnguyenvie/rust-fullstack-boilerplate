import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsDate, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { SubscriptionTier } from '@repo/core';

@ObjectType('PromoCode')
export class PromoCodeModel {
  @Field() id: string;
  @Field() code: string;
  @Field(() => SubscriptionTier) plan: SubscriptionTier;
  @Field(() => Int) durationDays: number;
  @Field(() => Int, { nullable: true }) maxRedemptions: number | null;
  @Field(() => Int) redeemedCount: number;
  @Field(() => Date, { nullable: true }) expiresAt: Date | null;
  @Field() active: boolean;
  @Field(() => String, { nullable: true }) note: string | null;
  @Field(() => Date) createdAt: Date;
}

/** SUB-28. */
@InputType()
export class CreatePromoCodeInput {
  @Field() @IsString() @Matches(/^[A-Za-z0-9]{4,32}$/) code: string;
  @Field(() => SubscriptionTier) @IsIn([SubscriptionTier.PLUS, SubscriptionTier.GOLD, SubscriptionTier.PLATINUM]) plan: SubscriptionTier;
  @Field(() => Int) @IsInt() @Min(1) @Max(365) durationDays: number;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsInt() @Min(1) maxRedemptions?: number;
  @Field(() => Date, { nullable: true }) @IsOptional() @IsDate() expiresAt?: Date;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MaxLength(200) note?: string;
}
