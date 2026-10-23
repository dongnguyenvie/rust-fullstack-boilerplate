/**
 * ENG-102, ENG-476: the `marketing` queue (campaigns: the delayed dispatch and one send per
 * member, MKT-12), its jobs and payloads; worker `./marketing.processor.ts`.
 */
export const MARKETING_QUEUE = 'marketing';

export const MARKETING_JOBS = {
  dispatchCampaign: 'marketing.dispatch-campaign',
  send: 'marketing.send',
} as const;

/** Payload of `marketing.dispatch-campaign`. */
export interface DispatchCampaignJob {
  campaignId: string;
}

/** Payload of `marketing.send`. */
export interface MarketingSendJob {
  deliveryId: string;
}

export type MarketingJob = DispatchCampaignJob | MarketingSendJob;
