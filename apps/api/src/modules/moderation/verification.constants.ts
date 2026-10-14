/** Request state; `NONE` is only what `myVerification` reports before any attempt. */
export enum VerificationStatus {
  STARTED = 'STARTED',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

/** MOD-65: reject reason keys. */
export enum VerificationRejectReason {
  POSE_MISMATCH = 'pose_mismatch',
  FACE_MISMATCH = 'face_mismatch',
  NOT_LIVE = 'not_live',
  LOW_QUALITY = 'low_quality',
  MULTIPLE_PEOPLE = 'multiple_people',
  OTHER = 'other',
}

export const VERIFICATION_RULES = {
  /** MOD-61: rejected requests in the window before `TOO_MANY_ATTEMPTS`. */
  maxRejectedAttempts: 5,
  attemptsWindowH: 24,
  /** MOD-60: a request nobody uploaded to is dropped after this long. */
  startedTtlH: 24,
  /** MOD-67: the selfie is deleted this many days after the decision. */
  selfieRetentionDays: 30,
  /** MOD-68: default `VERIFICATION_AUTO_APPROVE_AT`. */
  autoApproveAt: 95,
  /** MOD-69: references compared per request (main photo first). */
  maxReferences: 5,
  /** MOD-60: selfie upload types and size, as for photos. */
  contentTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/heic'],
  maxBytes: 10 * 1024 * 1024,
} as const;

