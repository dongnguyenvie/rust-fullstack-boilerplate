import { registerEnumType } from '@nestjs/graphql';
/** Error codes from accounts.md and profile.md that the users module raises. */
export const USER_ERRORS = {
  invalidFirstName: 'INVALID_FIRST_NAME',
  underage: 'UNDERAGE',
  invalidBirthday: 'INVALID_BIRTHDAY',
  birthdayLocked: 'BIRTHDAY_LOCKED',
  invalidLocation: 'INVALID_LOCATION',
  onboardingIncomplete: 'ONBOARDING_INCOMPLETE',
  identityInUse: 'IDENTITY_IN_USE',
  lastIdentity: 'LAST_IDENTITY',
  accountBanned: 'ACCOUNT_BANNED',
  invalidEmail: 'INVALID_EMAIL',
  otpExpired: 'OTP_EXPIRED',
  restoreUnavailable: 'RESTORE_UNAVAILABLE',
  notFound: 'NOT_FOUND',
  exportRateLimited: 'EXPORT_RATE_LIMITED',
  exportNotReady: 'EXPORT_NOT_READY',
  exportExpired: 'EXPORT_EXPIRED',
  onboardingRequired: 'ONBOARDING_REQUIRED',
  entitlementRequired: 'ENTITLEMENT_REQUIRED',
  placeNotFound: 'PLACE_NOT_FOUND',
  rateLimited: 'RATE_LIMITED',
} as const;

export type UserErrorCode = (typeof USER_ERRORS)[keyof typeof USER_ERRORS];

/** PRO-3: Unicode letters (Vietnamese diacritics included), combining marks, spaces, `-` and `'`. */
export const FIRST_NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} '-]*$/u;
export const FIRST_NAME_MAX = 30;

/** P1.2 / ACC-74: how long an identity that failed the 18+ check stays blocked. */
export const UNDERAGE_BLOCK_DAYS = 365;

/** PRO-10: a location update moving more than this always passes the throttle. */
export const LOCATION_THROTTLE_BYPASS_KM = 1;

/** ACC-62: lifetime of the restore token handed out with ACCOUNT_PENDING_DELETION. */
export const RESTORE_TOKEN_TTL_S = 15 * 60;

/** ACC-47: lifetime of a pending change-email request; matches the OTP TTL (ACC-4). */
export const EMAIL_CHANGE_TTL_S = 10 * 60;

/**
 * Domain events. Modules that keep member data listen to end matches, drop push
 * tokens or anonymise messages without the users module importing them.
 */
export const USER_EVENTS = {
  /** ACC-60: the member deleted their account (or was deleted as underage). */
  deleted: 'user.deleted',
  /** ACC-62: a deleted account was restored within the 30 days. */
  restored: 'user.restored',
  /** ACC-61: the purge job removed the member's data. */
  purged: 'user.purged',
  /** PRO-9: onboarding finished; status is now ACTIVE. */
  onboarded: 'user.onboarded',
} as const;

export interface UserLifecycleEvent {
  userId: string;
}

/** DIS-80: `last_active_at` is written at most once per this many seconds per member. */
export const LAST_ACTIVE_THROTTLE_S = 300;
export const lastActiveKey = (userId: string) => `last-active:${userId}`;

/** ACC-140..145: personal data export. */
export enum DataExportStatus {
  PENDING = 'PENDING',
  READY = 'READY',
  FAILED = 'FAILED',
  EXPIRED = 'EXPIRED',
}
registerEnumType(DataExportStatus, { name: 'DataExportStatus', description: 'State of a personal data export (ACC-140)' });

export const DATA_EXPORT = {
  /** ACC-140: one request per this many hours. */
  cooldownHours: 24,
  /** ACC-142: how long a ready export can be downloaded. */
  ttlDays: 7,
  /** ACC-143: lifetime of the storage URL handed out per download. */
  downloadUrlTtlS: 5 * 60,
  keyPrefix: 'exports',
} as const;
