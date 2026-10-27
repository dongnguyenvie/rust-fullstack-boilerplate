import { PROFILE_VIDEO_LIMITS } from '@repo/core';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';
import { useClient, useQuery } from 'urql';
import { fail, internalError, ok, readApiError, usePending, type Result } from '@/core/graphql';
import {
  ConfirmVideoUploadDocument,
  CreateVideoUploadDocument,
  DeleteVideoDocument,
  MyVideoDocument,
} from '@/graphql';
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
  const client = useClient();
  const [{ data, fetching }] = useQuery({ query: MyVideoDocument, requestPolicy: 'cache-and-network' });
  const [upload, setUpload] = useState<VideoUploadState>(null);
  const { pending, track } = usePending();

  const reload = useCallback(
    () => client.query(MyVideoDocument, {}, { requestPolicy: 'network-only' }).toPromise(),
    [client],
  );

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
        const { data, error } = await client
          .mutation(CreateVideoUploadDocument, { input: { contentType, sizeBytes, durationMs } })
          .toPromise();
        return data ? ok(data.createVideoUpload.upload) : fail(readApiError(error));
      },
      onProgress: (progress) => setUpload({ progress }),
      confirm: async ({ uploadId }) => {
        const { data, error } = await client
          .mutation(ConfirmVideoUploadDocument, {
            input: { uploadId, durationMs, width: asset.width, height: asset.height },
          })
          .toPromise();
        return data ? ok() : fail(readApiError(error));
      },
    });
    if (uploaded.ok) await reload();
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
      const result = await client.mutation(DeleteVideoDocument, {}).toPromise();
      await reload();
      return result.error ? fail(readApiError(result.error)) : ok();
    });

  return {
    video: data?.myVideo.video ?? null,
    loading: fetching && !data,
    upload,
    pending,
    pickAndUpload,
    remove,
  };
}
