import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { SubscriptionTier } from '@repo/core';
import { EntitlementSource } from '@repo/core';
import { EntitlementStatus } from '@repo/core';

@ObjectType()
export class Entitlement {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => SubscriptionTier, { nullable: false })
  plan!: string;

  /**
   * Null for PROMO and REFERRAL grants (no store transaction behind them).
   */
  @Field(() => String, {
    description: 'Null for PROMO and REFERRAL grants (no store transaction behind them).',
    nullable: true,
  })
  transactionId!: string | null;

  @Field(() => EntitlementSource, { defaultValue: 'STORE', nullable: false })
  source!: string;

  @Field(() => Date, { nullable: false })
  startsAt!: Date;

  /**
   * End of access: the store's expiry, or the end of grace.
   */
  @Field(() => Date, {
    description: "End of access: the store's expiry, or the end of grace.",
    nullable: false,
  })
  expiresAt!: Date;

  @Field(() => EntitlementStatus, { nullable: false })
  status!: string;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;
}
