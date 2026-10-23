import { MemberStatus, CampaignSegment, CampaignStatus } from '@repo/core';
import type { Campaign } from '@core/prisma/generated';
import type { AdminCampaign, CampaignStats } from './dtos/marketing.dto';

/** Shared by the campaign services (MKT-9): the member statuses that may receive marketing email. */
export const ELIGIBLE_STATUSES = [
  MemberStatus.ONBOARDING,
  MemberStatus.ACTIVE,
  MemberStatus.PAUSED,
  MemberStatus.HIDDEN,
];

export function toDto(row: Campaign, stats?: CampaignStats): AdminCampaign {
  const { dispatchJobId: _job, createdById: _by, recipientCount: _count, ...rest } = row;
  return {
    ...rest,
    segment: row.segment as CampaignSegment,
    status: row.status as CampaignStatus,
    stats: stats ?? emptyStats(),
  };
}

export function emptyStats(): CampaignStats {
  return { recipients: 0, queued: 0, sent: 0, skipped: 0, failed: 0, opened: 0 };
}
