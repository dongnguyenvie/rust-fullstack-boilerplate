import { Field, Int, ObjectType } from '@nestjs/graphql';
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
