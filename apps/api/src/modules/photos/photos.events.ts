

/** Domain events emitted by the photos module. */
export const PHOTO_EVENTS = {
  /** A photo row was created from a confirmed upload; the M4 screening job listens (MOD-3). */
  uploaded: 'photos.photoUploaded',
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
  uploaded: 'photos.videoUploaded',
} as const;

export interface VideoUploadedEvent {
  videoId: string;
  userId: string;
  storageKey: string;
  bucket: string;
}import { PhotoModerationStatus } from '@repo/core';

