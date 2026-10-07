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

/** ACC-3/4/6/7: email one-time code rules. */
export const OTP = {
  codeLength: 6,
  ttlMinutes: 10,
  maxAttempts: 5,
  resendCooldownSeconds: 60,
  /** Codes sent per email address per rolling 24 h. */
  perEmailPerDay: 10,
  /** Codes requested per IP per rolling hour. */
  perIpPerHour: 30,
} as const;
