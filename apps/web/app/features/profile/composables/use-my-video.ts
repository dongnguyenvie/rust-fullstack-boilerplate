import { ErrorCode, PROFILE_VIDEO_LIMITS } from '@repo/core';
import {
  confirmVideoUpload,
  createVideoUpload,
  deleteVideo as deleteMyVideo,
  myVideo,
} from '~/core/api/__generated__/member/photos/photos';
import type { CreateVideoUploadInput, ProfileVideo } from '~/core/api/__generated__/member/models';
import { apiFailure, errorFailure, WebErrorCode, type ApiFailure } from '~/core/api/api-errors';
import { putWithProgress } from '~/features/photos';
import { readVideoMetadata, VideoFileError, type VideoMetadata } from '../video-metadata';
import { computed, ref } from 'vue';

/**
 * The member's profile video (PRO-150..154): `myVideo`, and the upload flow
 * like photos (PRO-28): local checks → `createVideoUpload` → presigned PUT with
 * progress → `confirmVideoUpload`, which replaces the previous clip. Not part
 * of the form Save: every action applies at once.
 */
export function useMyVideo() {
  const video = ref<ProfileVideo | null>(null);
  /** 0..1 while a clip is going up, else null. */
  const progress = ref<number | null>(null);
  const failure = ref<ApiFailure | null>(null);
  const loadFailure = ref<ApiFailure | null>(null);

  const loading = ref(false);
  const deleting = ref(false);

  const uploading = computed(() => progress.value !== null);

  async function refresh(): Promise<ApiFailure | null> {
    loadFailure.value = null;
    loading.value = true;
    try {
      video.value = (await myVideo()).video ?? null;
      return null;
    } catch (error) {
      loadFailure.value = errorFailure(error);
      return loadFailure.value;
    } finally {
      loading.value = false;
    }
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

    let created;
    try {
      created = await createVideoUpload({
        contentType: contentType as CreateVideoUploadInput['contentType'],
        sizeBytes: file.size,
        durationMs: meta.durationMs,
      });
    } catch (error) {
      return errorFailure(error);
    }
    const { uploadId, uploadUrl } = created.upload;

    try {
      await putWithProgress(uploadUrl, file, contentType, (fraction) => {
        // The PUT is most of the wait; leave the last slice for confirm.
        progress.value = fraction * 0.95;
      });
    } catch {
      // A dropped connection or a refused PUT: shown as UPLOAD_FAILED and the member retries.
      return apiFailure(WebErrorCode.UPLOAD_FAILED);
    }

    try {
      video.value = (await confirmVideoUpload({ uploadId, ...meta })).video;
      return null;
    } catch (error) {
      return errorFailure(error);
    }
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
    deleting.value = true;
    try {
      await deleteMyVideo();
    } catch (error) {
      failure.value = errorFailure(error);
      return failure.value;
    } finally {
      deleting.value = false;
    }
    video.value = null;
    return null;
  }

  return {
    video,
    progress,
    uploading,
    deleting,
    failure,
    loadFailure,
    loading,
    refresh,
    upload,
    deleteVideo,
  };
}
