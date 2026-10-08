/**
 * PRO-24 / MOD-1 / CHA-8: moderation state of a member's photo or video: profile photos and videos
 * (`moderationStatus`) and chat photos (`Message.photoStatus`).
 */
export enum PhotoModerationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}
