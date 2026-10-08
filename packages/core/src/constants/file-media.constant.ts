import { FileStatus } from '../enums/file-media.enum';

/**
 * `ATTACHED` must never be here: an attached file backs a live profile photo or
 * chat message, so the orphan cleanup deleting its S3 object would break it.
 */
export const DELETABLE_FILE_STATUSES: readonly FileStatus[] = [
  FileStatus.PENDING,
  FileStatus.UPLOADED,
  FileStatus.DELETED,
];
