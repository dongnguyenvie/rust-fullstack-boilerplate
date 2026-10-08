import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { SubscriptionTier } from '@repo/core';
import { Int } from '@nestjs/graphql';
import { PromoRedemption } from '../promo-redemption/promo-redemption.model';
import { PromoCodeCount } from './promo-code-count.output';

@ObjectType()
export class PromoCode {
  @Field(() => ID, { nullable: false })
  id!: string;

  /**
   * Upper-case, A-Z and 0-9.
   */
  @Field(() => String, { description: 'Upper-case, A-Z and 0-9.', nullable: false })
  code!: string;

  @Field(() => SubscriptionTier, { nullable: false })
  plan!: string;

  @Field(() => Int, { nullable: false })
  durationDays!: number;

  @Field(() => Int, { nullable: true })
  maxRedemptions!: number | null;

  @Field(() => Int, { defaultValue: 0, nullable: false })
  redeemedCount!: number;

  /**
   * Last moment the code can be redeemed.
   */
  @Field(() => Date, { description: 'Last moment the code can be redeemed.', nullable: true })
  expiresAt!: Date | null;

  @Field(() => Boolean, { defaultValue: true, nullable: false })
  isActive!: boolean;

  @Field(() => String, { nullable: true })
  note!: string | null;

  @Field(() => String, { nullable: true })
  createdById!: string | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;

  @Field(() => [PromoRedemption], { nullable: true })
  redemptions?: Array<PromoRedemption>;

  @Field(() => PromoCodeCount, { nullable: false })
  _count?: PromoCodeCount;
}
