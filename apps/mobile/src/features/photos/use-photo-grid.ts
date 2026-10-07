import { randomUUID } from 'expo-crypto';
import { useCallback, useRef, useState } from 'react';
import { useClient, useQuery, type CombinedError } from 'urql';
import { PHOTO_LIMITS } from '@repo/core';
import { readAuthError } from '@/features/auth';
import type { PhotoFieldsFragment } from '@/graphql/graphql';
import { ConfirmPhotoUploadMutation, CreatePhotoUploadMutation, DeletePhotoMutation, MyPhotosQuery, ReorderPhotosMutation } from './photos.graphql';
import { PHOTO_MIN_SIDE_PX, preparePhoto, type LocalImage } from './prepare';
import { putWithProgress, readFile } from './upload';

/** PRO-20: a profile holds 2–9 photos. */
export const PHOTOS_MIN = PHOTO_LIMITS.min;
export const PHOTOS_MAX = PHOTO_LIMITS.max;

const CONTENT_TYPE = 'image/jpeg';

/** A local photo on its way to the API; it becomes a server photo once confirmed. */
export type PhotoUpload = {
  key: string;
  original: LocalImage;
  status: 'uploading' | 'failed';
  /** 0–1 of the PUT. */
  progress: number;
  /** API or local error code (`photos.errors.<code>`) while `failed`. */
  errorCode: string | null;
  /** Set once the bytes are stored, so a retry only repeats `confirmPhotoUpload`. */
  uploaded: { uploadId: string; width: number; height: number } | null;
};

class UploadError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

const apiError = (error: CombinedError | undefined) => new UploadError(error ? readAuthError(error).code : 'UNKNOWN');

/**
 * The member's photos plus uploads in flight, for the onboarding step and the profile tab.
 * Upload: resize → `createPhotoUpload` → PUT with progress → `confirmPhotoUpload` (PRO-28).
 * PUTs run in parallel; confirms run one at a time in queue order, because the API appends each
 * confirmed photo at the next position: picking two at once keeps the first picked one first.
 */
export function usePhotoGrid() {
  const client = useClient();
  const [{ data, fetching }] = useQuery({ query: MyPhotosQuery, requestPolicy: 'cache-and-network' });
  const [uploads, setUploads] = useState<PhotoUpload[]>([]);
  const [removing, setRemoving] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  /** Settles when the last queued upload is done confirming (or failed). */
  const confirmTurn = useRef<Promise<void>>(Promise.resolve());

  const photos: PhotoFieldsFragment[] = [...(data?.myPhotos.data ?? [])].sort((a, b) => a.position - b.position);
  /** PRO-7: rejected photos keep their slot but do not count toward the minimum. */
  const usableCount = photos.filter((p) => p.moderationStatus !== 'REJECTED').length;
  const freeSlots = Math.max(0, PHOTOS_MAX - photos.length - uploads.length);

  const patch = useCallback((key: string, next: Partial<PhotoUpload>) => {
    setUploads((list) => list.map((u) => (u.key === key ? { ...u, ...next } : u)));
  }, []);

  const reload = useCallback(() => client.query(MyPhotosQuery, {}, { requestPolicy: 'network-only' }).toPromise(), [client]);

  const run = useCallback(
    async (upload: PhotoUpload) => {
      const { key } = upload;
      patch(key, { status: 'uploading', progress: upload.uploaded ? 1 : 0, errorCode: null });
      // Reserve the confirm turn now, before any await, so it follows the queue order.
      const previous = confirmTurn.current;
      let release = () => {};
      confirmTurn.current = new Promise((resolve) => (release = resolve));
      try {
        let uploaded = upload.uploaded;
        if (!uploaded) {
          const image = await preparePhoto(upload.original);
          if (Math.min(image.width, image.height) < PHOTO_MIN_SIDE_PX) throw new UploadError('PHOTO_INVALID');
          const body = await readFile(image.uri);
          const created = await client
            .mutation(CreatePhotoUploadMutation, { input: { contentType: CONTENT_TYPE, sizeBytes: body.size } })
            .toPromise();
          if (!created.data) throw apiError(created.error);
          const { uploadId, uploadUrl } = created.data.createPhotoUpload.data;
          await putWithProgress(uploadUrl, body, CONTENT_TYPE, (progress) => patch(key, { progress })).catch(() => {
            throw new UploadError('NETWORK');
          });
          uploaded = { uploadId, width: image.width, height: image.height };
          patch(key, { uploaded, progress: 1 });
        }
        await previous;
        const confirmed = await client.mutation(ConfirmPhotoUploadMutation, { input: uploaded }).toPromise();
        if (!confirmed.data) throw apiError(confirmed.error);
        await reload();
        setUploads((list) => list.filter((u) => u.key !== key));
      } catch (error) {
        patch(key, { status: 'failed', errorCode: error instanceof UploadError ? error.code : 'UNKNOWN' });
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
        errorCode: null,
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

  /** Deletes a server photo; `PHOTOS_MIN` applies only after onboarding (PRO-23). */
  const remove = useCallback(
    async (photoId: string) => {
      setRemoving(photoId);
      setErrorCode(null);
      const result = await client.mutation(DeletePhotoMutation, { input: { id: photoId } }).toPromise();
      if (result.error) setErrorCode(readAuthError(result.error).code);
      await reload();
      setRemoving(null);
    },
    [client, reload],
  );

  /** PRO-22: the complete ordered list of the member's photo ids; position 0 becomes the main photo. */
  const reorder = useCallback(
    async (photoIds: string[]) => {
      setErrorCode(null);
      const result = await client.mutation(ReorderPhotosMutation, { input: { photoIds } }).toPromise();
      if (result.error) setErrorCode(readAuthError(result.error).code);
      await reload();
      return !result.error;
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
    errorCode,
    add,
    retry,
    discard,
    remove,
    reorder,
    setErrorCode,
  };
}

export type PhotoGridState = ReturnType<typeof usePhotoGrid>;
