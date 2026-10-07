import { useMutation, useQuery } from 'villus';
import { PROFILE_VIDEO_LIMITS } from '@repo/core';
import {
  ConfirmVideoUploadDocument,
  CreateVideoUploadDocument,
  DeleteVideoDocument,
  MyVideoDocument,
  type MyVideoFieldsFragment,
} from '~/graphql/graphql';
import { operationFailure } from '~/modules/graphql/graphql-errors';
import { putWithProgress } from '~/modules/photos/put-with-progress';

/** What the browser reads from the clip before uploading (PRO-154). */
export interface VideoMetadata {
  durationMs: number;
  width: number;
  height: number;
}

/** A local refusal, before anything is sent: wrong type, too big, too long, unreadable. */
class VideoFileError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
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
      const meta = { durationMs: Math.round(video.duration * 1000), width: video.videoWidth, height: video.videoHeight };
      done();
      if (!Number.isFinite(meta.durationMs) || meta.durationMs <= 0 || !meta.width || !meta.height) {
        reject(new VideoFileError('VIDEO_UNREADABLE'));
      } else resolve(meta);
    };
    video.onerror = () => {
      done();
      reject(new VideoFileError('VIDEO_UNREADABLE'));
    };
    video.src = url;
  });
}

/**
 * The member's profile video (PRO-150..154): `myVideo`, and the upload flow
 * like photos (PRO-28): local checks → `createVideoUpload` → presigned PUT with
 * progress → `confirmVideoUpload`, which replaces the previous clip. Not part
 * of the form Save: every action applies at once.
 */
export function useMyVideo() {
  const video = ref<MyVideoFieldsFragment | null>(null);
  /** 0..1 while a clip is going up, else null. */
  const progress = ref<number | null>(null);
  const lastError = ref<string | null>(null);
  const loadFailed = ref(false);

  const query = useQuery({ query: MyVideoDocument, fetchOnMount: false });
  const create = useMutation(CreateVideoUploadDocument);
  const confirm = useMutation(ConfirmVideoUploadDocument);
  const remove = useMutation(DeleteVideoDocument);

  const uploading = computed(() => progress.value !== null);
  const deleting = computed(() => remove.isFetching.value);

  async function load(): Promise<boolean> {
    loadFailed.value = false;
    const { data, error } = await query.execute({ cachePolicy: 'network-only' });
    if (error || !data) {
      loadFailed.value = true;
      return false;
    }
    video.value = data.myVideo.data ?? null;
    return true;
  }

  async function upload(file: File): Promise<boolean> {
    if (uploading.value) return false;
    lastError.value = null;
    progress.value = 0;
    try {
      const contentType = file.type;
      if (!(PROFILE_VIDEO_LIMITS.contentTypes as readonly string[]).includes(contentType)) {
        throw new VideoFileError('VIDEO_TYPE');
      }
      if (file.size > PROFILE_VIDEO_LIMITS.maxBytes) throw new VideoFileError('VIDEO_TOO_LARGE');
      const meta = await readVideoMetadata(file);
      if (meta.durationMs > PROFILE_VIDEO_LIMITS.maxDurationMs) throw new VideoFileError('VIDEO_TOO_LONG');

      const created = await create.execute({ input: { contentType, sizeBytes: file.size, durationMs: meta.durationMs } });
      if (created.error || !created.data) throw new VideoFileError(operationFailure(created.error!).code);
      const { uploadId, uploadUrl } = created.data.createVideoUpload.data;

      await putWithProgress(uploadUrl, file, contentType, (fraction) => {
        // The PUT is most of the wait; leave the last slice for confirm.
        progress.value = fraction * 0.95;
      });

      const confirmed = await confirm.execute({ input: { uploadId, ...meta } });
      if (confirmed.error || !confirmed.data) throw new VideoFileError(operationFailure(confirmed.error!).code);
      video.value = confirmed.data.confirmVideoUpload.data;
      return true;
    } catch (error) {
      lastError.value = error instanceof VideoFileError ? error.code : 'UPLOAD_FAILED';
      return false;
    } finally {
      progress.value = null;
    }
  }

  async function deleteVideo(): Promise<boolean> {
    lastError.value = null;
    const { error } = await remove.execute();
    if (error) {
      lastError.value = operationFailure(error).code;
      return false;
    }
    video.value = null;
    return true;
  }

  return { video, progress, uploading, deleting, lastError, loadFailed, loading: query.isFetching, load, upload, deleteVideo };
}
