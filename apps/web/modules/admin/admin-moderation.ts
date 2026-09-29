import { PermissionKey } from '@repo/core';
import { MemberStatus, ModerationActionType, ReportReason } from '~/graphql/graphql';

/**
 * Reason keys offered by the action form (MOD-16). They mirror the report
 * reasons, lower-cased, so a sanction reads the same as the report behind it;
 * `underage` is the key MOD-18 names.
 */
export const SANCTION_REASONS = [
  'fake_profile',
  'harassment',
  'inappropriate_messages',
  'inappropriate_photos',
  'offline_behavior',
  'spam_scam',
  'underage',
  'other',
] as const;

export type SanctionReason = (typeof SANCTION_REASONS)[number];

/** The sanction reason a report reason reads as, to prefill Take action from a report (ADM-28). */
export const REPORT_REASON_SANCTION: Record<ReportReason, SanctionReason> = {
  [ReportReason.FAKE_PROFILE]: 'fake_profile',
  [ReportReason.HARASSMENT]: 'harassment',
  [ReportReason.INAPPROPRIATE_MESSAGES]: 'inappropriate_messages',
  [ReportReason.INAPPROPRIATE_PHOTOS]: 'inappropriate_photos',
  [ReportReason.OFFLINE_BEHAVIOR]: 'offline_behavior',
  [ReportReason.SPAM_SCAM]: 'spam_scam',
  [ReportReason.UNDERAGE]: 'underage',
  [ReportReason.OTHER]: 'other',
};

/** MOD-65 selfie rejection reasons; the API (`VerificationRejectReason`) enforces the same keys. */
export const VERIFICATION_REJECT_REASONS = [
  'pose_mismatch',
  'face_mismatch',
  'not_live',
  'low_quality',
  'multiple_people',
  'other',
] as const;

/**
 * Reason keys for rejecting a photo (`reviewPhoto` REJECT, ADM-29). The key is
 * stored on the screening and shown to the member as "Photo not allowed".
 */
export const PHOTO_REJECT_REASONS = [
  'nudity',
  'sexual_content',
  'violence',
  'hate_symbols',
  'drugs',
  'no_person',
  'not_own_photo',
  'minor_alone',
  'contact_info',
  'other',
] as const;

/** MOD-16 and moderation.md Actions; the API (`MODERATION_RULES`) enforces the same. */
export const SANCTION_RULES = { noteMin: 10, noteMax: 2000, suspendDaysMin: 1, suspendDaysMax: 90 } as const;

export const ACTION_PERMISSION: Record<ModerationActionType, PermissionKey> = {
  [ModerationActionType.WARN]: PermissionKey.USER_WARN,
  [ModerationActionType.SUSPEND]: PermissionKey.USER_SUSPEND,
  [ModerationActionType.BAN]: PermissionKey.USER_BAN,
  [ModerationActionType.RESTORE]: PermissionKey.USER_RESTORE,
  [ModerationActionType.CLEAR_CONTENT]: PermissionKey.CONTENT_CLEAR,
};

/** Which actions make sense for a status: restore only lifts something, a ban only lands on a live account. */
export function availableActions(status: MemberStatus): ModerationActionType[] {
  if (status === MemberStatus.DELETED) return [];
  if (status === MemberStatus.BANNED) return [ModerationActionType.RESTORE];
  const sanctions = [
    ModerationActionType.WARN,
    ModerationActionType.CLEAR_CONTENT,
    ModerationActionType.SUSPEND,
    ModerationActionType.BAN,
  ];
  return status === MemberStatus.SUSPENDED || status === MemberStatus.HIDDEN
    ? [...sanctions, ModerationActionType.RESTORE]
    : sanctions;
}
