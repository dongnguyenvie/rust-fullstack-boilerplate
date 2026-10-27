import { randomUUID } from 'expo-crypto';
import { useCallback, useRef, useState } from 'react';
import { useClient, useQuery } from 'urql';
import { PHOTO_LIMITS, PhotoModerationStatus } from '@repo/core';
import { fail, internalError, ok, readApiError, type ApiError, type Result } from '@/core/graphql';
import { IMAGE_CONTENT_TYPE, type LocalImage } from '@/shared/utils/image';
import { reportError } from '@/core/observability';
import { putMedia } from '@/core/upload';
import {
  ConfirmPhotoUploadDocument,
  CreatePhotoUploadDocument,
  DeletePhotoDocument,
  MyPhotosDocument,
  ReorderPhotosDocument,
} from '@/graphql';
import type { PhotoFieldsFragment } from '@/graphql';
import { preparePhoto } from '../prepare';

/** A local photo on its way to the API; it becomes a server photo once confirmed. */
export type PhotoUpload = {
  key: string;
  original: LocalImage;
  status: 'uploading' | 'failed';
  /** 0–1 of the PUT. */
  progress: number;
  /** API or local error (`photos.errors.<code>`) while `failed`. */
  error: ApiError | null;
  /** Set once the bytes are stored, so a retry only repeats `confirmPhotoUpload`. */
  uploaded: { uploadId: string; width: number; height: number } | null;
};

/**
 * The member's photos plus uploads in flight, for the onboarding step and the profile tab.
 * Upload: resize → `createPhotoUpload` → PUT with progress → `confirmPhotoUpload` (PRO-28).
 * PUTs run in parallel; confirms run one at a time in queue order, because the API appends each
 * confirmed photo at the next position: picking two at once keeps the first picked one first.
 */
export function usePhotoGrid() {
  const client = useClient();
  const [{ data, fetching }] = useQuery({ query: MyPhotosDocument, requestPolicy: 'cache-and-network' });
  const [uploads, setUploads] = useState<PhotoUpload[]>([]);
  const [removing, setRemoving] = useState<string | null>(null);
  /** Settles when the last queued upload is done confirming (or failed). */
  const confirmTurn = useRef<Promise<void>>(Promise.resolve());

  const photos: PhotoFieldsFragment[] = [...(data?.myPhotos.photos ?? [])].sort(
    (a, b) => a.position - b.position,
  );
  /** PRO-7: rejected photos keep their slot but do not count toward the minimum. */
  const usableCount = photos.filter((p) => p.moderationStatus !== PhotoModerationStatus.REJECTED).length;
  const freeSlots = Math.max(0, PHOTO_LIMITS.max - photos.length - uploads.length);

  const patch = useCallback((key: string, next: Partial<PhotoUpload>) => {
    setUploads((list) => list.map((u) => (u.key === key ? { ...u, ...next } : u)));
  }, []);

  const reload = useCallback(
    () => client.query(MyPhotosDocument, {}, { requestPolicy: 'network-only' }).toPromise(),
    [client],
  );

  const run = useCallback(
    async (upload: PhotoUpload) => {
      const { key } = upload;
      patch(key, { status: 'uploading', progress: upload.uploaded ? 1 : 0, error: null });
      // Reserve the confirm turn now, before any await, so it follows the queue order.
      const previous = confirmTurn.current;
      let release = () => {};
      confirmTurn.current = new Promise((resolve) => (release = resolve));
      const send = async (): Promise<Result> => {
        let uploaded = upload.uploaded;
        if (!uploaded) {
          const image = await preparePhoto(upload.original);
          if (Math.min(image.width, image.height) < PHOTO_LIMITS.minSidePx)
            return fail({ code: 'PHOTO_INVALID' });
          const put = await putMedia({
            file: { uri: image.uri, contentType: IMAGE_CONTENT_TYPE },
            create: async (sizeBytes) => {
              const { data, error } = await client
                .mutation(CreatePhotoUploadDocument, {
                  input: { contentType: IMAGE_CONTENT_TYPE, sizeBytes },
                })
                .toPromise();
              return data ? ok(data.createPhotoUpload.upload) : fail(readApiError(error));
            },
            onProgress: (progress) => patch(key, { progress }),
          });
          if (!put.ok) return put;
          uploaded = { uploadId: put.value.uploadId, width: image.width, height: image.height };
          patch(key, { uploaded, progress: 1 });
        }
        await previous;
        const { data, error } = await client
          .mutation(ConfirmPhotoUploadDocument, { input: uploaded })
          .toPromise();
        return data ? ok() : fail(readApiError(error));
      };
      try {
        const result = await send();
        if (!result.ok) return patch(key, { status: 'failed', error: result.error });
        await reload();
        setUploads((list) => list.filter((u) => u.key !== key));
      } catch (error) {
        reportError(error, 'photos.upload');
        patch(key, { status: 'failed', error: internalError() });
      } finally {
        // A failure before the turn still waits for it, so a later upload never jumps ahead.
        void previous.then(release);
      }
    },
    [client, patch, reload],
  );

  /** Queues picked images, up to the free slots; extra ones are dropped. */
  const add = useCallback(
    (images: LocalImage[]) => {
      const queued: PhotoUpload[] = images.slice(0, freeSlots).map((original) => ({
        key: randomUUID(),
        original,
        status: 'uploading',
        progress: 0,
        error: null,
        uploaded: null,
      }));
      if (queued.length === 0) return;
      setUploads((list) => [...list, ...queued]);
      queued.forEach((u) => void run(u));
    },
    [freeSlots, run],
  );

  const retry = useCallback((upload: PhotoUpload) => void run(upload), [run]);

  const discard = useCallback((key: string) => setUploads((list) => list.filter((u) => u.key !== key)), []);

  /** Deletes a server photo; `PHOTO_LIMITS.min` applies only after onboarding (PRO-23). */
  const remove = useCallback(
    async (photoId: string): Promise<Result> => {
      setRemoving(photoId);
      const result = await client.mutation(DeletePhotoDocument, { input: { id: photoId } }).toPromise();
      await reload();
      setRemoving(null);
      return result.error ? fail(readApiError(result.error)) : ok();
    },
    [client, reload],
  );

  /** PRO-22: the complete ordered list of the member's photo ids; position 0 becomes the main photo. */
  const reorder = useCallback(
    async (photoIds: string[]): Promise<Result> => {
      const result = await client.mutation(ReorderPhotosDocument, { input: { photoIds } }).toPromise();
      await reload();
      return result.error ? fail(readApiError(result.error)) : ok();
    },
    [client, reload],
  );

  return {
    photos,
    uploads,
    loading: fetching && !data,
    usableCount,
    freeSlots,
    uploading: uploads.some((u) => u.status === 'uploading'),
    removing,
    add,
    retry,
    discard,
    remove,
    reorder,
  };
}

export type PhotoGridState = ReturnType<typeof usePhotoGrid>;
