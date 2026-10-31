import { SubscriptionTier } from '@repo/core';

/** SUB-28: the plans a code can grant. */
export const PROMO_PLANS = [SubscriptionTier.PLUS, SubscriptionTier.GOLD, SubscriptionTier.PLATINUM] as const;

export interface PromoCodeForm {
  code: string;
  plan: SubscriptionTier;
  durationDays: number;
  maxRedemptions: string;
  /** `YYYY-MM-DD`, the last day the code can be redeemed. */
  expiresOn: string;
  note: string;
}

export function emptyPromoCodeForm(): PromoCodeForm {
  return {
    code: '',
    plan: SubscriptionTier.PLUS,
    durationDays: 30,
    maxRedemptions: '',
    expiresOn: '',
    note: '',
  };
}
