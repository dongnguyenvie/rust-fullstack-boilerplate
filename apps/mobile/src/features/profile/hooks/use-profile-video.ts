import { PROFILE_VIDEO_LIMITS } from '@repo/core';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  attempt,
  fail,
  internalError,
  ok,
  usePending,
  type CreateVideoUploadInput,
  type Result,
} from '@/core/api';
import {
  confirmVideoUpload,
  createVideoUpload,
  deleteVideo,
  useMyVideo,
} from '@/core/api/__generated__/photos/photos';
import { reportError } from '@/core/observability';
import { uploadMedia } from '@/core/upload';

const EXTENSION_TYPES: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
};

/** The picker's MIME type, or one guessed from the file extension. */
function videoContentType(asset: ImagePicker.ImagePickerAsset): string | null {
  if (asset.mimeType) return asset.mimeType;
  const extension = (asset.fileName ?? asset.uri).split('?')[0]?.split('.').pop()?.toLowerCase() ?? '';
  return EXTENSION_TYPES[extension] ?? null;
}

export type VideoUploadState = { progress: number } | null;

/**
 * PRO-150..154: the member's video and its upload flow. Upload and delete act at once (not part
 * of the Edit profile Save): pick (≤ 15 s) → local checks → `createVideoUpload` → PUT with
 * progress → `confirmVideoUpload`, which replaces the previous clip.
 */
export function useProfileVideo() {
  const q = useMyVideo();
  const { refetch } = q;
  const [upload, setUpload] = useState<VideoUploadState>(null);
  const { pending, track } = usePending();

  async function send(asset: ImagePicker.ImagePickerAsset): Promise<Result> {
    const contentType = videoContentType(asset);
    if (!contentType || !(PROFILE_VIDEO_LIMITS.contentTypes as readonly string[]).includes(contentType))
      return fail({ code: 'VIDEO_TYPE' });
    const durationMs = Math.round(asset.duration ?? 0);
    if (durationMs <= 0) return fail({ code: 'VIDEO_INVALID' });
    if (durationMs > PROFILE_VIDEO_LIMITS.maxDurationMs) return fail({ code: 'VIDEO_TOO_LONG' });
    if (asset.fileSize && asset.fileSize > PROFILE_VIDEO_LIMITS.maxBytes)
      return fail({ code: 'VIDEO_TOO_LARGE' });
    setUpload({ progress: 0 });
    const uploaded = await uploadMedia({
      file: {
        uri: asset.uri,
        contentType,
        maxBytes: PROFILE_VIDEO_LIMITS.maxBytes,
        tooLargeCode: 'VIDEO_TOO_LARGE',
      },
      create: async (sizeBytes) => {
        const created = await attempt(() =>
          createVideoUpload({
            contentType: contentType as CreateVideoUploadInput['contentType'],
            sizeBytes,
            durationMs,
          }),
        );
        return created.ok ? ok(created.value.upload) : created;
      },
      onProgress: (progress) => setUpload({ progress }),
      confirm: async ({ uploadId }) => {
        const confirmed = await attempt(() =>
          confirmVideoUpload({ uploadId, durationMs, width: asset.width, height: asset.height }),
        );
        return confirmed.ok ? ok() : confirmed;
      },
    });
    if (uploaded.ok) await refetch();
    return uploaded;
  }

  /** Opens the library limited to 15 s (PRO-154: the app records nothing) and uploads the clip. */
  async function pickAndUpload(): Promise<Result> {
    let result: ImagePicker.ImagePickerResult;
    try {
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        videoMaxDuration: PROFILE_VIDEO_LIMITS.maxDurationMs / 1000,
        allowsEditing: true,
        quality: 1,
      });
    } catch (e) {
      reportError(e, 'profile.video.picker');
      return fail(internalError());
    }
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return ok();
    const sent = await send(asset);
    setUpload(null);
    return sent;
  }

  const remove = (): Promise<Result> =>
    track(async () => {
      const result = await attempt(deleteVideo);
      await refetch();
      return result.ok ? ok() : result;
    });

  return {
    video: q.data?.video ?? null,
    loading: q.isPending,
    upload,
    pending,
    pickAndUpload,
    remove,
  };
}
