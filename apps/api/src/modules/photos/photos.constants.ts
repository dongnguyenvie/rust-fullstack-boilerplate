import { PHOTO_LIMITS } from '@repo/core';

/** PRO-20: a profile holds 2–9 photos. */
export const PHOTOS_MIN = PHOTO_LIMITS.min;
export const PHOTOS_MAX = PHOTO_LIMITS.max;

/** PRO-21: accepted upload types and size. */
export const PHOTO_CONTENT_TYPES = PHOTO_LIMITS.contentTypes;
export const PHOTO_MAX_BYTES = PHOTO_LIMITS.maxBytes;
export const PHOTO_MIN_SIDE_PX = PHOTO_LIMITS.minSidePx;

/** MAT-27: width of the server-made likes-you blur (also Top Picks' locked tiles). */
export const LIKES_YOU_BLUR_WIDTH_PX = 48;
export const LIKES_YOU_BLUR_SIGMA = 8;
