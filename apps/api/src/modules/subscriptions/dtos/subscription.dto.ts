import { Field, Int, ObjectType } from '@nestjs/graphql';
import { EntitlementSource, EntitlementStatus, SubscriptionStore, SubscriptionTier } from '@repo/core';

/** SUB-4, SUB-16: the member's current plan; the free plan has no status, expiry or store. */
@ObjectType()
export class MySubscription {
  @Field(() => SubscriptionTier) plan: SubscriptionTier;
  /** `GRACE` drives the "update your payment method" banner (SUB-16). */
  @Field(() => EntitlementStatus, { nullable: true }) status: EntitlementStatus | null;
  @Field(() => Date, { nullable: true }) expiresAt: Date | null;
  @Field() willRenew: boolean;
  @Field(() => SubscriptionStore, { nullable: true }) store: SubscriptionStore | null;
  /** The store's own subscription page; the app never cancels or changes a plan itself. */
  @Field(() => String, { nullable: true }) managementUrl: string | null;
  /** SUB-25: the plan is in a store free-trial period. */
  @Field() isTrial: boolean;
  /** SUB-30: what granted the plan; null on the free plan. */
  @Field(() => EntitlementSource, { nullable: true }) source: EntitlementSource | null;
}

/** One row of the paywall; the localised price comes from the store by `productId`. */
@ObjectType()
export class SubscriptionProduct {
  @Field() productId: string;
  @Field(() => SubscriptionTier) plan: SubscriptionTier;
  @Field(() => Int) periodMonths: number;
}
