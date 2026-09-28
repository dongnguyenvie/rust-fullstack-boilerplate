/** How a member signs in. */
export enum AuthProvider {
  EMAIL = 'EMAIL',
  GOOGLE = 'GOOGLE',
  APPLE = 'APPLE',
  PHONE = 'PHONE',
  FACEBOOK = 'FACEBOOK',
}

/** What a client sends to `signInWithFacebook` (ACC-170): a Graph access token or an iOS Limited Login OIDC token. */
export enum FacebookTokenKind {
  ACCESS_TOKEN = 'ACCESS_TOKEN',
  LIMITED_LOGIN = 'LIMITED_LOGIN',
}

export enum DevicePlatform {
  IOS = 'IOS',
  ANDROID = 'ANDROID',
  WEB = 'WEB',
}

/** Legal documents a member consents to. */
export enum ConsentDocument {
  TERMS = 'TERMS',
  PRIVACY = 'PRIVACY',
}

/** Member lifecycle, see specs/heart-flint/accounts.md "Member status". */
export enum MemberStatus {
  ONBOARDING = 'ONBOARDING',
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  HIDDEN = 'HIDDEN',
  SUSPENDED = 'SUSPENDED',
  BANNED = 'BANNED',
  DELETED = 'DELETED',
}

/** Wire values of the `code` field on auth errors. */
export enum AuthErrorCode {
  INVALID_EMAIL = 'INVALID_EMAIL',
  INVALID_PHONE = 'INVALID_PHONE',
  PHONE_COUNTRY_NOT_ALLOWED = 'PHONE_COUNTRY_NOT_ALLOWED',
  OTP_EXPIRED = 'OTP_EXPIRED',
  OTP_INVALID = 'OTP_INVALID',
  OTP_LOCKED = 'OTP_LOCKED',
  OTP_COOLDOWN = 'OTP_COOLDOWN',
  RATE_LIMITED = 'RATE_LIMITED',
  INVALID_ID_TOKEN = 'INVALID_ID_TOKEN',
  IDENTITY_IN_USE = 'IDENTITY_IN_USE',
  CONSENT_REQUIRED = 'CONSENT_REQUIRED',
  CONSENT_OUTDATED = 'CONSENT_OUTDATED',
  SESSION_REVOKED = 'SESSION_REVOKED',
  ACCOUNT_SUSPENDED = 'ACCOUNT_SUSPENDED',
  ACCOUNT_BANNED = 'ACCOUNT_BANNED',
  ACCOUNT_PENDING_DELETION = 'ACCOUNT_PENDING_DELETION',
}
