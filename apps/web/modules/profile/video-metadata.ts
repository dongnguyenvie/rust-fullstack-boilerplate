import { WebErrorCode } from '~/core/graphql/graphql-errors';

/** The browser could not read the clip's metadata; the other local checks return their failure directly. */
export class VideoFileError extends Error {
  constructor(readonly code: typeof WebErrorCode.VIDEO_UNREADABLE) {
    super(code);
  }
}

/** What the browser reads from the clip before uploading (PRO-154). */
export interface VideoMetadata {
  durationMs: number;
  width: number;
  height: number;
}

/** Duration and size from a temporary `<video>` element (metadata only, nothing plays). */
export function readVideoMetadata(file: File): Promise<VideoMetadata> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    const done = () => {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    };
    video.preload = 'metadata';
    video.muted = true;
    video.onloadedmetadata = () => {
      const meta = {
        durationMs: Math.round(video.duration * 1000),
        width: video.videoWidth,
        height: video.videoHeight,
      };
      done();
      if (!Number.isFinite(meta.durationMs) || meta.durationMs <= 0 || !meta.width || !meta.height) {
        reject(new VideoFileError(WebErrorCode.VIDEO_UNREADABLE));
      } else resolve(meta);
    };
    video.onerror = () => {
      done();
      reject(new VideoFileError(WebErrorCode.VIDEO_UNREADABLE));
    };
    video.src = url;
  });
}
