import { ErrorCode, PHOTO_LIMITS } from '@repo/core';
import { useMutation, useQuery } from 'villus';
import {
  ConfirmPhotoUploadDocument,
  CreatePhotoUploadDocument,
  DeletePhotoDocument,
  MyPhotosDocument,
  PhotoModerationStatus,
  ReorderPhotosDocument,
  type MyPhotoFieldsFragment,
} from '~/graphql';
import { reportError } from '~/core/analytics/report-error';
import { apiFailure, operationFailure, WebErrorCode, type ApiFailure } from '~/core/graphql/graphql-errors';
import { PHOTO_UPLOAD_TYPE } from '../photo-limits';
import { putWithProgress } from '../put-with-progress';
import { PhotoFileError, resizeImage } from '../resize-image';
import { computed, onScopeDispose, ref } from 'vue';

/** A file on its way up: shown as a tile with a progress ring until it becomes a photo. */
export interface PendingUpload {
  key: string;
  previewUrl: string;
  /** 0..1 */
  progress: number;
  /** Set when this upload failed; the tile then offers a dismiss. */
  failure: ApiFailure | null;
}

/**
 * The member's own photos (PRO-20 to PRO-29) with the web upload flow:
 * resize → `createPhotoUpload` → presigned PUT with progress →
 * `confirmPhotoUpload`. Files go up one at a time so they take positions in
 * the order they were picked. Used by onboarding and the profile editor.
 */
export function useMyPhotos() {
  const photos = ref<MyPhotoFieldsFragment[]>([]);
  const uploads = ref<PendingUpload[]>([]);
  const failure = ref<ApiFailure | null>(null);

  const list = useQuery({ query: MyPhotosDocument, fetchOnMount: false });
  const create = useMutation(CreatePhotoUploadDocument);
  const confirm = useMutation(ConfirmPhotoUploadDocument);
  const remove = useMutation(DeletePhotoDocument);
  const reorder = useMutation(ReorderPhotosDocument);

  /** Non-rejected photos count toward the 2-photo minimum (PRO-7). */
  const usableCount = computed(
    () => photos.value.filter((photo) => photo.moderationStatus !== PhotoModerationStatus.REJECTED).length,
  );
  const activeUploads = computed(() => uploads.value.filter((upload) => !upload.failure).length);
  /** Rejected photos keep their slot (PRO-29), as do uploads in flight. */
  const freeSlots = computed(() => Math.max(0, PHOTO_LIMITS.max - photos.value.length - activeUploads.value));
  const hasMinimum = computed(() => usableCount.value >= PHOTO_LIMITS.min);
  const busy = computed(() => activeUploads.value > 0);

  async function refresh(): Promise<ApiFailure | null> {
    const { data, error } = await list.execute();
    if (error || !data) {
      failure.value = operationFailure(error);
      return failure.value;
    }
    photos.value = [...data.myPhotos.photos].sort((a, b) => a.position - b.position);
    return null;
  }

  function patchUpload(key: string, patch: Partial<PendingUpload>) {
    uploads.value = uploads.value.map((upload) => (upload.key === key ? { ...upload, ...patch } : upload));
  }

  function dismissUpload(key: string) {
    const upload = uploads.value.find((item) => item.key === key);
    if (upload) URL.revokeObjectURL(upload.previewUrl);
    uploads.value = uploads.value.filter((item) => item.key !== key);
  }

  /** One file through resize, create, PUT and confirm; the failure of the step that failed, else `null`. */
  async function uploadOne(file: File, key: string): Promise<ApiFailure | null> {
    if (
      !(PHOTO_LIMITS.contentTypes as readonly string[]).includes(file.type) &&
      !file.type.startsWith('image/')
    ) {
      return apiFailure(WebErrorCode.PHOTO_UNREADABLE);
    }
    let image: Awaited<ReturnType<typeof resizeImage>>;
    try {
      image = await resizeImage(file);
    } catch (error) {
      if (error instanceof PhotoFileError) return apiFailure(error.code);
      reportError(error, 'photos.resize');
      return apiFailure(WebErrorCode.UPLOAD_FAILED);
    }
    if (image.blob.size > PHOTO_LIMITS.maxBytes) return apiFailure(WebErrorCode.PHOTO_TOO_LARGE);

    const created = await create.execute({
      input: { contentType: PHOTO_UPLOAD_TYPE, sizeBytes: image.blob.size },
    });
    if (created.error || !created.data) return operationFailure(created.error);
    const { uploadId, uploadUrl } = created.data.createPhotoUpload.upload;

    try {
      await putWithProgress(uploadUrl, image.blob, PHOTO_UPLOAD_TYPE, (fraction) =>
        // The PUT is most of the wait; leave the last slice for confirm.
        patchUpload(key, { progress: fraction * 0.95 }),
      );
    } catch {
      // A dropped connection or a refused PUT: the tile says so and the member retries.
      return apiFailure(WebErrorCode.UPLOAD_FAILED);
    }

    const confirmed = await confirm.execute({
      input: { uploadId, width: image.width, height: image.height },
    });
    if (confirmed.error || !confirmed.data) return operationFailure(confirmed.error);
    photos.value = [...photos.value, confirmed.data.confirmPhotoUpload.photo].sort(
      (a, b) => a.position - b.position,
    );
    dismissUpload(key);
    return null;
  }

  let queue: Promise<void> = Promise.resolve();

  /** Takes up to the free slots from `files`; extra files are reported as `PHOTOS_MAX`. */
  function addFiles(files: Iterable<File>) {
    failure.value = null;
    const picked = [...files].filter(
      (file) => file.type.startsWith('image/') || file.name.toLowerCase().endsWith('.heic'),
    );
    const accepted = picked.slice(0, freeSlots.value);
    if (accepted.length < picked.length) failure.value = apiFailure(ErrorCode.PHOTOS_MAX);
    for (const file of accepted) {
      const key = crypto.randomUUID();
      uploads.value = [
        ...uploads.value,
        { key, previewUrl: URL.createObjectURL(file), progress: 0, failure: null },
      ];
      queue = queue.then(async () => {
        const uploadFailure = await uploadOne(file, key);
        if (uploadFailure) patchUpload(key, { failure: uploadFailure });
      });
    }
  }

  async function deletePhoto(id: string): Promise<ApiFailure | null> {
    failure.value = null;
    const { error } = await remove.execute({ input: { id } });
    if (error) {
      failure.value = operationFailure(error);
      return failure.value;
    }
    // Positions are compacted server-side (PRO-23); reload rather than guess.
    return refresh();
  }

  /** Moves a photo and sends the full new order (PRO-22). */
  async function movePhoto(from: number, to: number): Promise<ApiFailure | null> {
    if (from === to || from < 0 || to < 0 || from >= photos.value.length || to >= photos.value.length)
      return null;
    failure.value = null;
    const previous = photos.value;
    const next = [...previous];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved!);
    photos.value = next;
    const { data, error } = await reorder.execute({ input: { photoIds: next.map((photo) => photo.id) } });
    if (error || !data) {
      photos.value = previous;
      failure.value = operationFailure(error);
      return failure.value;
    }
    photos.value = [...data.reorderPhotos.photos].sort((a, b) => a.position - b.position);
    return null;
  }

  onScopeDispose(() => {
    for (const upload of uploads.value) URL.revokeObjectURL(upload.previewUrl);
  });

  return {
    photos,
    uploads,
    failure,
    usableCount,
    freeSlots,
    hasMinimum,
    busy,
    loading: list.isFetching,
    refresh,
    addFiles,
    dismissUpload,
    deletePhoto,
    movePhoto,
  };
}
