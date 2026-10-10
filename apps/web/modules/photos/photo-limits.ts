/** Web-only upload settings; the PRO-20 / PRO-21 limits the API enforces are `PHOTO_LIMITS` in @repo/core. */

/** What the web uploads (PRO-21 MVP): JPEG, longest side ≤ 1080 px, metadata dropped by the re-encode. */
export const PHOTO_UPLOAD_TYPE = 'image/jpeg';
export const PHOTO_MAX_SIDE_PX = 1080;
export const PHOTO_JPEG_QUALITY = 0.85;
