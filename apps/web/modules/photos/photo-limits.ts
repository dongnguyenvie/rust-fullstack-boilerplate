/** PRO-20 / PRO-21, mirrored from the API's photos.constants.ts. */
import { PHOTO_LIMITS } from '@repo/core';

export const PHOTOS_MIN = PHOTO_LIMITS.min;
export const PHOTOS_MAX = PHOTO_LIMITS.max;
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
export const PHOTO_MIN_SIDE_PX = 320;
export const PHOTO_INPUT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'] as const;

/** What the web uploads (PRO-21 MVP): JPEG, longest side ≤ 1080 px, metadata dropped by the re-encode. */
export const PHOTO_UPLOAD_TYPE = 'image/jpeg';
export const PHOTO_MAX_SIDE_PX = 1080;
export const PHOTO_JPEG_QUALITY = 0.85;
