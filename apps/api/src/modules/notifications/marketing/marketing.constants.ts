import { registerEnumType } from '@nestjs/graphql';

/** MKT-3: where a consent change came from. Persisted; add values, never rename. */
export enum MarketingConsentSource {
  SETTINGS = 'SETTINGS',
  ONBOARDING = 'ONBOARDING',
  UNSUBSCRIBE_LINK = 'UNSUBSCRIBE_LINK',
  ONE_CLICK = 'ONE_CLICK',
  BOUNCE = 'BOUNCE',
  COMPLAINT = 'COMPLAINT',
}
registerEnumType(MarketingConsentSource, { name: 'MarketingConsentSource' });

/** The sources a member may send from the app (`setMarketingEmailOptIn`). */
export enum MemberConsentSource {
  SETTINGS = 'SETTINGS',
  ONBOARDING = 'ONBOARDING',
}
registerEnumType(MemberConsentSource, { name: 'MemberConsentSource' });

/** MKT-8. */
export enum CampaignSegment {
  ALL_OPTED_IN = 'ALL_OPTED_IN',
  INACTIVE_14_DAYS = 'INACTIVE_14_DAYS',
  INACTIVE_30_DAYS = 'INACTIVE_30_DAYS',
  NO_PHOTOS = 'NO_PHOTOS',
}
registerEnumType(CampaignSegment, { name: 'CampaignSegment' });

/** MKT-11. */
export enum CampaignStatus {
  DRAFT = 'DRAFT',
  SCHEDULED = 'SCHEDULED',
  SENDING = 'SENDING',
  SENT = 'SENT',
  CANCELLED = 'CANCELLED',
}
registerEnumType(CampaignStatus, { name: 'CampaignStatus' });

export enum CampaignDeliveryStatus {
  QUEUED = 'QUEUED',
  SENT = 'SENT',
  SKIPPED = 'SKIPPED',
  FAILED = 'FAILED',
}

export enum CampaignLocale {
  EN = 'en',
  VI = 'vi',
}
registerEnumType(CampaignLocale, { name: 'CampaignLocale' });

export const MARKETING_ERRORS = {
  campaignNotFound: 'CAMPAIGN_NOT_FOUND',
  campaignNotEditable: 'CAMPAIGN_NOT_EDITABLE',
  invalidSchedule: 'INVALID_SCHEDULE',
  invalidUnsubscribeToken: 'INVALID_UNSUBSCRIBE_TOKEN',
  noTestRecipient: 'NO_TEST_RECIPIENT',
} as const;
export type MarketingErrorCode = (typeof MARKETING_ERRORS)[keyof typeof MARKETING_ERRORS];

export const MARKETING_LIMITS = {
  /** MKT-10: one marketing email per member per this many days. */
  frequencyCapDays: 7,
  /** MKT-11: how far ahead a campaign can be scheduled. */
  maxScheduleAheadDays: 30,
  /** MKT-12: send throttle of the `marketing` worker. */
  sendsPerSecond: 10,
  /** Recipients created per transaction while dispatching. */
  dispatchBatch: 500,
  /** MKT-8: `NO_PHOTOS` waits this long after sign-up. */
  noPhotosAfterHours: 24,
  /** Onboarding requires this many photos (PRO rules). */
  minPhotos: 2,
  pageSize: 25,
  maxPageSize: 100,
};

/** Payload of `marketing.dispatch-campaign`. */
export interface DispatchCampaignJob {
  campaignId: string;
}

/** Payload of `marketing.send`. */
export interface MarketingSendJob {
  deliveryId: string;
}
