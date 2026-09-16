import { useMutation, useQuery } from 'villus';
import {
  ConfirmPhotoUploadDocument,
  CreatePhotoUploadDocument,
  DeletePhotoDocument,
  MyPhotosDocument,
  PhotoModerationStatus,
  ReorderPhotosDocument,
  type MyPhotoFragment,
} from '~/graphql/graphql';
import { errorCode, type GraphQLErrorLike } from '~/modules/graphql/graphql-errors';
import { PHOTO_INPUT_TYPES, PHOTO_MAX_BYTES, PHOTO_UPLOAD_TYPE, PHOTOS_MAX, PHOTOS_MIN } from '../photo-limits';
import { putWithProgress } from '../put-with-progress';
import { PhotoFileError, resizeImage } from '../resize-image';

/** A file on its way up: shown as a tile with a progress ring until it becomes a photo. */
export interface PendingUpload {
  key: string;
  previewUrl: string;
  /** 0..1 */
  progress: number;
  /** Set when this upload failed; the tile then offers a dismiss. */
  errorCode: string | null;
}

function firstCode(error: { graphqlErrors?: unknown[]; isGraphQLError: boolean } | null): string {
  if (!error) return 'generic';
  if (!error.isGraphQLError) return 'NETWORK';
  return errorCode(error.graphqlErrors?.[0] as GraphQLErrorLike | undefined) ?? 'generic';
}

/**
 * The member's own photos (PRO-20 to PRO-29) with the web upload flow:
 * resize → `createPhotoUpload` → presigned PUT with progress →
 * `confirmPhotoUpload`. Files go up one at a time so they take positions in
 * the order they were picked. Used by onboarding and the profile editor.
 */
export function useMyPhotos() {
  const photos = ref<MyPhotoFragment[]>([]);
  const uploads = ref<PendingUpload[]>([]);
  const lastError = ref<string | null>(null);

  const list = useQuery({ query: MyPhotosDocument, fetchOnMount: false });
  const create = useMutation(CreatePhotoUploadDocument);
  const confirm = useMutation(ConfirmPhotoUploadDocument);
  const remove = useMutation(DeletePhotoDocument);
  const reorder = useMutation(ReorderPhotosDocument);

  /** Non-rejected photos count toward the 2-photo minimum (PRO-7). */
  const usableCount = computed(
    () => photos.value.filter((photo) => photo.moderationStatus !== PhotoModerationStatus.REJECTED).length,
  );
  const activeUploads = computed(() => uploads.value.filter((upload) => !upload.errorCode).length);
  /** Rejected photos keep their slot (PRO-29), as do uploads in flight. */
  const freeSlots = computed(() => Math.max(0, PHOTOS_MAX - photos.value.length - activeUploads.value));
  const hasMinimum = computed(() => usableCount.value >= PHOTOS_MIN);
  const busy = computed(() => activeUploads.value > 0);

  async function load(): Promise<boolean> {
    const { data, error } = await list.execute({ cachePolicy: 'network-only' });
    if (error || !data) {
      lastError.value = firstCode(error);
      return false;
    }
    photos.value = [...data.myPhotos.data].sort((a, b) => a.position - b.position);
    return true;
  }

  function patchUpload(key: string, patch: Partial<PendingUpload>) {
    uploads.value = uploads.value.map((upload) => (upload.key === key ? { ...upload, ...patch } : upload));
  }

  function dismissUpload(key: string) {
    const upload = uploads.value.find((item) => item.key === key);
    if (upload) URL.revokeObjectURL(upload.previewUrl);
    uploads.value = uploads.value.filter((item) => item.key !== key);
  }

  async function uploadOne(file: File, key: string) {
    try {
      if (!(PHOTO_INPUT_TYPES as readonly string[]).includes(file.type) && !file.type.startsWith('image/')) {
        throw new PhotoFileError('PHOTO_UNREADABLE');
      }
      const image = await resizeImage(file);
      if (image.blob.size > PHOTO_MAX_BYTES) throw new PhotoFileError('PHOTO_TOO_LARGE');

      const created = await create.execute({ input: { contentType: PHOTO_UPLOAD_TYPE, sizeBytes: image.blob.size } });
      if (created.error || !created.data) throw new Error(firstCode(created.error));
      const { uploadId, uploadUrl } = created.data.createPhotoUpload.data;

      await putWithProgress(uploadUrl, image.blob, PHOTO_UPLOAD_TYPE, (fraction) =>
        // The PUT is most of the wait; leave the last slice for confirm.
        patchUpload(key, { progress: fraction * 0.95 }),
      );

      const confirmed = await confirm.execute({ input: { uploadId, width: image.width, height: image.height } });
      if (confirmed.error || !confirmed.data) throw new Error(firstCode(confirmed.error));
      photos.value = [...photos.value, confirmed.data.confirmPhotoUpload.data].sort((a, b) => a.position - b.position);
      dismissUpload(key);
    } catch (error) {
      const code = error instanceof PhotoFileError ? error.code : error instanceof Error ? error.message : 'generic';
      patchUpload(key, { errorCode: /^[A-Z_]+$/.test(code) ? code : 'UPLOAD_FAILED' });
    }
  }

  let queue: Promise<void> = Promise.resolve();

  /** Takes up to the free slots from `files`; extra files are reported as `PHOTOS_MAX`. */
  function addFiles(files: Iterable<File>) {
    lastError.value = null;
    const picked = [...files].filter((file) => file.type.startsWith('image/') || file.name.toLowerCase().endsWith('.heic'));
    const accepted = picked.slice(0, freeSlots.value);
    if (accepted.length < picked.length) lastError.value = 'PHOTOS_MAX';
    for (const file of accepted) {
      const key = crypto.randomUUID();
      uploads.value = [...uploads.value, { key, previewUrl: URL.createObjectURL(file), progress: 0, errorCode: null }];
      queue = queue.then(() => uploadOne(file, key));
    }
  }

  async function deletePhoto(id: string): Promise<boolean> {
    lastError.value = null;
    const { error } = await remove.execute({ input: { id } });
    if (error) {
      lastError.value = firstCode(error);
      return false;
    }
    // Positions are compacted server-side (PRO-23); reload rather than guess.
    return load();
  }

  /** Moves a photo and sends the full new order (PRO-22). */
  async function movePhoto(from: number, to: number): Promise<boolean> {
    if (from === to || from < 0 || to < 0 || from >= photos.value.length || to >= photos.value.length) return true;
    lastError.value = null;
    const previous = photos.value;
    const next = [...previous];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved!);
    photos.value = next;
    const { data, error } = await reorder.execute({ input: { photoIds: next.map((photo) => photo.id) } });
    if (error || !data) {
      photos.value = previous;
      lastError.value = firstCode(error);
      return false;
    }
    photos.value = [...data.reorderPhotos.data].sort((a, b) => a.position - b.position);
    return true;
  }

  onScopeDispose(() => {
    for (const upload of uploads.value) URL.revokeObjectURL(upload.previewUrl);
  });

  return {
    photos,
    uploads,
    lastError,
    usableCount,
    freeSlots,
    hasMinimum,
    busy,
    loading: list.isFetching,
    load,
    addFiles,
    dismissUpload,
    deletePhoto,
    movePhoto,
  };
}
