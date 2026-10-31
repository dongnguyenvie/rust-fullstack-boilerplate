import { ModerationDecision } from '@repo/core';
import {
  adminPhotoQueue,
  adminReviewPhoto,
} from '~/core/api/__generated__/admin/admin-moderation/admin-moderation';
import type { PhotoItem, ReviewPhotoInputBodyDecision } from '~/core/api/__generated__/admin/models';
import { adminCall, useCursorPages } from '~/features/admin';
import type { ApiFailure } from '~/core/api/api-errors';
import { ref } from 'vue';

export type PhotoQueueRow = PhotoItem;

const PAGE_SIZE = 48;

/** Photo queue (MOD-14): urgent first, then oldest; a decided photo leaves the grid. */
export function usePhotoQueue() {
  const rows = ref<PhotoQueueRow[]>([]);
  const loading = ref(true);
  const busy = ref(false);
  const failure = ref<ApiFailure | null>(null);
  const pages = useCursorPages();

  async function load() {
    busy.value = true;
    const result = await adminCall(() =>
      adminPhotoQueue({ first: PAGE_SIZE, ...(pages.after.value ? { after: pages.after.value } : {}) }),
    );
    busy.value = false;
    loading.value = false;
    failure.value = result.failure;
    if (result.failure) {
      rows.value = [];
      return;
    }
    rows.value = result.data.data ?? [];
    pages.received(result.data.pageInfo);
  }

  function refresh() {
    pages.reset();
    return load();
  }

  function goTo(page: number) {
    pages.page.value = page;
    return load();
  }

  /** `reason` is required for a rejection (a PHOTO_REJECT_REASONS key). */
  async function review(
    id: string,
    decision: ModerationDecision,
    reason?: string,
  ): Promise<ApiFailure | null> {
    const result = await adminCall(() =>
      adminReviewPhoto(id, {
        decision: decision as ReviewPhotoInputBodyDecision,
        ...(decision === ModerationDecision.REJECT && reason ? { reason } : {}),
      }),
    );
    if (!result.failure) rows.value = rows.value.filter((row) => row.id !== id);
    return result.failure;
  }

  return { rows, loading, busy, failure, pages, refresh, goTo, review };
}
