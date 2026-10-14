export enum CampaignDeliveryStatus {
  QUEUED = 'QUEUED',
  SENT = 'SENT',
  SKIPPED = 'SKIPPED',
  FAILED = 'FAILED',
}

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

/** Provider event (MKT-17), already mapped to our shape. */
export interface EmailProviderEvent {
  type: 'bounce' | 'complaint' | 'open';
  email?: string | null;
  messageId?: string | null;
}
