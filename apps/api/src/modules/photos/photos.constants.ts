import { registerEnumType } from '@nestjs/graphql';

/** PRO-20: a profile holds 2–9 photos. */
export const PHOTOS_MIN = 2;
export const PHOTOS_MAX = 9;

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

/** Domain events emitted by the photos module. */
export const PHOTO_EVENTS = {
  /** A photo row was created from a confirmed upload; the M4 screening job listens (MOD-3). */
  uploaded: 'photo.uploaded',
} as const;

export interface PhotoUploadedEvent {
  photoId: string;
  userId: string;
  fileId: string;
  storageKey: string;
  bucket: string;
  moderationStatus: PhotoModerationStatus;
}

/** PRO-151: a video row was created from a confirmed upload; moderation screens it (MOD-71). */
export const VIDEO_EVENTS = {
  uploaded: 'video.uploaded',
} as const;

export interface VideoUploadedEvent {
  videoId: string;
  userId: string;
  storageKey: string;
  bucket: string;
}

/** Error codes from the profile spec (PRO-20..23). */
export const PHOTO_ERRORS = {
  max: 'PHOTOS_MAX',
  min: 'PHOTOS_MIN',
  invalid: 'PHOTO_INVALID',
  invalidOrder: 'INVALID_ORDER',
  /** PRO-150 */
  videoInvalid: 'VIDEO_INVALID',
  notFound: 'NOT_FOUND',
} as const;
