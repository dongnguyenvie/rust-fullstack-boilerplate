import { registerEnumType } from '@nestjs/graphql';
import { PHOTO_LIMITS } from '@repo/core';

/** PRO-20: a profile holds 2–9 photos. */
export const PHOTOS_MIN = PHOTO_LIMITS.min;
export const PHOTOS_MAX = PHOTO_LIMITS.max;

/** PRO-21: accepted upload types and size. */
export const PHOTO_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'] as const;
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
export const PHOTO_MIN_SIDE_PX = 320;

/** PRO-24 / MOD-1: the public moderation status of a photo. */
export enum PhotoModerationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

registerEnumType(PhotoModerationStatus, {
  name: 'PhotoModerationStatus',
  description: 'Moderation status of a profile photo',
});

