import { ModerationActionType, PhotoReviewKind, PhotoReviewStatus } from './moderation.constants';

/** Domain events, emitted after commit. */
export const MODERATION_EVENTS = {
  photoDecided: 'moderation.photoDecided',
  actionTaken: 'moderation.actionTaken',
} as const;

export interface PhotoDecidedEvent {
  reviewId: string;
  kind: PhotoReviewKind;
  userId: string;
  photoId: string | null;
  messageId: string | null;
  videoId: string | null;
  status: PhotoReviewStatus;
  automatic: boolean;
}

export interface ModerationActionEvent {
  actionId: string;
  userId: string;
  type: ModerationActionType;
  reason: string;
  expiresAt: Date | null;
}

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
