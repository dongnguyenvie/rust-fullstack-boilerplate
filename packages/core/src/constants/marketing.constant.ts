import { MarketingConsentSource } from '../enums/marketing.enum';

/** The subset of `MarketingConsentSource` a member may send from the app (`setMarketingEmailOptIn`). */
export const MemberConsentSource = {
  SETTINGS: MarketingConsentSource.SETTINGS,
  ONBOARDING: MarketingConsentSource.ONBOARDING,
} as const;
export type MemberConsentSource = (typeof MemberConsentSource)[keyof typeof MemberConsentSource];
