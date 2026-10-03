import { createHash } from 'node:crypto';

/**
 * Normalises `S3_KEY_PREFIX` (e.g. `/dev/alice`) to end with a single `/`; empty stays empty.
 * The only copy of this rule: configuration and the demo seed both call it.
 */
export const normalizeKeyPrefix = (raw: string | undefined): string =>
  (raw || '').replace(/^\/+|\/+$/g, '').replace(/(.)$/, '$1/');

/**
 * Logical object keys (no `S3_KEY_PREFIX`; `S3Service` adds that). Every writer
 * builds its key here. Anything derived from a member's data sits under a
 * user-scoped prefix so a purge can find it from the user id.
 */
export const storageKeys = {
  /** Upload folder of a `File` row: `files/<userId>/<featureType>[/<folder>]`. */
  fileFolder: (userId: string, featureType: string, folder?: string | null) =>
    `files/${userId}/${featureType.toLowerCase()}${folder ? `/${folder}` : ''}`,
  /** Blurred "Likes You" copy of a photo (MAT-27). The hash keeps the photo id out of the URL. */
  blur: (userId: string, photoId: string) =>
    `derived/${userId}/blur/${createHash('sha256').update(photoId).digest('hex').slice(0, 40)}.jpg`,
  /** Copy of a rejected photo held for review. */
  heldRejection: (reviewId: string) => `moderation/rejected/${reviewId}`,
  /** Folder of one report's evidence copies. */
  evidenceFolder: (snapshotId: string) => `evidence/${snapshotId}`,
  /** A member's personal data export ZIP. */
  dataExport: (userId: string, exportId: string) => `exports/${userId}/${exportId}.zip`,
} as const;
