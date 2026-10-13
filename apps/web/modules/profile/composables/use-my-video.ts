import { useMutation, useQuery } from 'villus';
import { ErrorCode, PROFILE_VIDEO_LIMITS } from '@repo/core';
import {
  ConfirmVideoUploadDocument,
  CreateVideoUploadDocument,
  DeleteVideoDocument,
  MyVideoDocument,
  type MyVideoFieldsFragment,
} from '~/graphql';
import { apiFailure, operationFailure, WebErrorCode, type ApiFailure } from '~/modules/graphql/graphql-errors';
import { putWithProgress } from '~/modules/photos/put-with-progress';

/** What the browser reads from the clip before uploading (PRO-154). */
export interface VideoMetadata {
  durationMs: number;
  width: number;
  height: number;
}

/** The browser could not read the clip's metadata; the other local checks return their failure directly. */
class VideoFileError extends Error {
  constructor(readonly code: typeof WebErrorCode.VIDEO_UNREADABLE) {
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
  const failure = ref<ApiFailure | null>(null);
  const loadFailure = ref<ApiFailure | null>(null);

  const query = useQuery({ query: MyVideoDocument, fetchOnMount: false });
  const create = useMutation(CreateVideoUploadDocument);
  const confirm = useMutation(ConfirmVideoUploadDocument);
  const remove = useMutation(DeleteVideoDocument);

  const uploading = computed(() => progress.value !== null);
  const deleting = computed(() => remove.isFetching.value);

  async function load(): Promise<ApiFailure | null> {
    loadFailure.value = null;
    const { data, error } = await query.execute({ cachePolicy: 'network-only' });
    if (error || !data) {
      loadFailure.value = operationFailure(error);
      return loadFailure.value;
    }
    video.value = data.myVideo.video ?? null;
    return null;
  }

  /** Local checks → create → PUT → confirm; the failure of the step that failed, else `null`. */
  async function send(file: File): Promise<ApiFailure | null> {
    const contentType = file.type;
    if (!(PROFILE_VIDEO_LIMITS.contentTypes as readonly string[]).includes(contentType)) {
      return apiFailure(WebErrorCode.VIDEO_TYPE);
    }
    if (file.size > PROFILE_VIDEO_LIMITS.maxBytes) return apiFailure(WebErrorCode.VIDEO_TOO_LARGE);
    let meta: VideoMetadata;
    try {
      meta = await readVideoMetadata(file);
    } catch (error) {
      if (error instanceof VideoFileError) return apiFailure(error.code);
      throw error;
    }
    if (meta.durationMs > PROFILE_VIDEO_LIMITS.maxDurationMs) return apiFailure(WebErrorCode.VIDEO_TOO_LONG);

    const created = await create.execute({ input: { contentType, sizeBytes: file.size, durationMs: meta.durationMs } });
    if (created.error || !created.data) return operationFailure(created.error);
    const { uploadId, uploadUrl } = created.data.createVideoUpload.upload;

    try {
      await putWithProgress(uploadUrl, file, contentType, (fraction) => {
        // The PUT is most of the wait; leave the last slice for confirm.
        progress.value = fraction * 0.95;
      });
    } catch {
      // A dropped connection or a refused PUT: shown as UPLOAD_FAILED and the member retries.
      return apiFailure(WebErrorCode.UPLOAD_FAILED);
    }

    const confirmed = await confirm.execute({ input: { uploadId, ...meta } });
    if (confirmed.error || !confirmed.data) return operationFailure(confirmed.error);
    video.value = confirmed.data.confirmVideoUpload.video;
    return null;
  }

  async function upload(file: File): Promise<ApiFailure | null> {
    if (uploading.value) return apiFailure(ErrorCode.OPERATION_IN_PROGRESS);
    failure.value = null;
    progress.value = 0;
    try {
      failure.value = await send(file);
      return failure.value;
    } finally {
      progress.value = null;
    }
  }

  async function deleteVideo(): Promise<ApiFailure | null> {
    failure.value = null;
    const { error } = await remove.execute();
    if (error) {
      failure.value = operationFailure(error);
      return failure.value;
    }
    video.value = null;
    return null;
  }

  return { video, progress, uploading, deleting, failure, loadFailure, loading: query.isFetching, load, upload, deleteVideo };
}
