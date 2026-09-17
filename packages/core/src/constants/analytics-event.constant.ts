/** Analytics event names (ENG-13): snake_case, shared by api, web and mobile so they can't drift. */
export const AnalyticsEvent = {
  // Client events
  APP_OPENED: 'app_opened',
  SIGN_IN_STARTED: 'sign_in_started',
  ONBOARDING_STEP_VIEWED: 'onboarding_step_viewed',
  PUSH_PERMISSION_RESULT: 'push_permission_result',
  PAYWALL_VIEWED: 'paywall_viewed',
  PURCHASE_STARTED: 'purchase_started',
  PURCHASE_FAILED: 'purchase_failed',
  UPSELL_VIEWED: 'upsell_viewed',
  DECK_VIEWED: 'deck_viewed',
  PROFILE_OPENED: 'profile_opened',
  SUPPORT_SUBMITTED: 'support_submitted',
} as const;

export type AnalyticsEventName = (typeof AnalyticsEvent)[keyof typeof AnalyticsEvent];

/** Properties each client event may carry; never free text, email or names (ENG-10). */
export interface AnalyticsEventProperties {
  [AnalyticsEvent.APP_OPENED]: Record<string, never>;
  [AnalyticsEvent.SIGN_IN_STARTED]: { method: 'email' | 'google' | 'apple' };
  [AnalyticsEvent.ONBOARDING_STEP_VIEWED]: { step: string };
  [AnalyticsEvent.PUSH_PERMISSION_RESULT]: { result: 'granted' | 'denied' | 'skipped' };
  [AnalyticsEvent.PAYWALL_VIEWED]: { entry_point: string };
  [AnalyticsEvent.PURCHASE_STARTED]: { product_id: string };
  [AnalyticsEvent.PURCHASE_FAILED]: { product_id: string; reason: string };
  [AnalyticsEvent.UPSELL_VIEWED]: { entry_point: string };
  [AnalyticsEvent.DECK_VIEWED]: Record<string, never>;
  [AnalyticsEvent.PROFILE_OPENED]: { source: string };
  [AnalyticsEvent.SUPPORT_SUBMITTED]: { category: string };
}
