import { registerEnumType } from '@nestjs/graphql';

/** MOD-60: the poses a selfie can ask for; the apps label each in EN and VI. */
export enum VerificationPose {
  PEACE_SIGN = 'PEACE_SIGN',
  THUMBS_UP = 'THUMBS_UP',
  HAND_ON_CHIN = 'HAND_ON_CHIN',
  WAVE = 'WAVE',
  TOUCH_NOSE = 'TOUCH_NOSE',
  COVER_ONE_EYE = 'COVER_ONE_EYE',
}

/** Request state; `NONE` is only what `myVerification` reports before any attempt. */
export enum VerificationStatus {
  STARTED = 'STARTED',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum MemberVerificationStatus {
  NONE = 'NONE',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum VerificationMethod {
  MANUAL = 'MANUAL',
  AUTOMATIC = 'AUTOMATIC',
}

export enum VerificationDecision {
  APPROVE = 'APPROVE',
  REJECT = 'REJECT',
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

export enum FaceVerificationProviderName {
  STUB = 'stub',
  REKOGNITION = 'rekognition',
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

export const VERIFICATION_EVENTS = {
  submitted: 'moderation.verificationSubmitted',
  /** MOD-63, NTF-27: emitted after commit; notifications push the member. */
  decided: 'moderation.verificationDecided',
} as const;

export interface VerificationSubmittedEvent {
  requestId: string;
}

export interface VerificationDecidedEvent {
  requestId: string;
  userId: string;
  approved: boolean;
}

registerEnumType(VerificationPose, { name: 'VerificationPose', description: 'Pose a verification selfie must show (MOD-60)' });
registerEnumType(MemberVerificationStatus, { name: 'MemberVerificationStatus', description: 'A member\'s verification state (MOD-63)' });
registerEnumType(VerificationDecision, { name: 'VerificationDecision', description: 'Moderator decision on a verification (MOD-65)' });
registerEnumType(VerificationMethod, { name: 'VerificationMethod', description: 'Moderator or automatic check (MOD-68)' });
