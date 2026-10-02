/**
 * File vocabularies stored in the database and exposed over GraphQL. Centralised
 * because the API writes the rows and the clients build uploads from the same
 * closed sets.
 */

export enum FileStatus {
  PENDING = 'PENDING',
  UPLOADED = 'UPLOADED',
  ATTACHED = 'ATTACHED',
  DELETED = 'DELETED',
}

export enum FileFeatureType {
  PROFILE_PHOTO = 'PROFILE_PHOTO',
  CHAT_PHOTO = 'CHAT_PHOTO',
  /** CHA-82: a chat voice note; never public. */
  CHAT_VOICE = 'CHAT_VOICE',
  /** PRO-150: the member's profile video; private, read through signed URLs. */
  PROFILE_VIDEO = 'PROFILE_VIDEO',
  /** MOD-60: a posed selfie for verification; never public. */
  VERIFICATION_SELFIE = 'VERIFICATION_SELFIE',
  /** APP-15: a screenshot on a support request; never public, image ≤ 5 MB. */
  SUPPORT_SCREENSHOT = 'SUPPORT_SCREENSHOT',
}

/**
 * `ATTACHED` must never be here: an attached file backs a live profile photo or
 * chat message, so the orphan cleanup deleting its S3 object would break it.
 */
export const DELETABLE_FILE_STATUSES: readonly FileStatus[] = [
  FileStatus.PENDING,
  FileStatus.UPLOADED,
  FileStatus.DELETED,
];
