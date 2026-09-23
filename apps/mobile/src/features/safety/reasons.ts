import type { ReportReason } from '@/graphql/graphql';

/** The report reasons in the spec's order (safety.md Reasons); labels are `safety.reasons.<key>`. */
export const REPORT_REASONS: ReportReason[] = [
  'FAKE_PROFILE',
  'INAPPROPRIATE_PHOTOS',
  'INAPPROPRIATE_MESSAGES',
  'HARASSMENT',
  'SPAM_SCAM',
  'UNDERAGE',
  'OFFLINE_BEHAVIOR',
  'OTHER',
];

/** Optional note with any reason, required for `OTHER`. */
export const DETAILS_MAX = 500;
