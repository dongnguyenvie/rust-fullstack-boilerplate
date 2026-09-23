import { ReportContext, ReportReason } from '~/graphql/graphql';

/** The reasons in the order of the spec's table (safety.md Reasons). */
export const REPORT_REASONS = [
  ReportReason.FAKE_PROFILE,
  ReportReason.INAPPROPRIATE_PHOTOS,
  ReportReason.INAPPROPRIATE_MESSAGES,
  ReportReason.HARASSMENT,
  ReportReason.SPAM_SCAM,
  ReportReason.UNDERAGE,
  ReportReason.OFFLINE_BEHAVIOR,
  ReportReason.OTHER,
] as const;

/** Max length of the free-text note; required for `OTHER`. */
export const REPORT_DETAILS_MAX = 500;

/** Who the block or report is about, and where it was started (SAF-9). */
export interface SafetyTarget {
  userId: string;
  name: string | null;
  context: ReportContext;
  /** From a chat: the conversation whose last messages become evidence (SAF-12). */
  conversationId?: string | null;
  /** Where to go once the person is gone (WEB-67); stays put when omitted. */
  leaveTo?: string;
}

export type SafetyDialog = { kind: 'block' | 'report'; target: SafetyTarget };
