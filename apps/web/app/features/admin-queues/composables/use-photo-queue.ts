import {
  AdminPhotoQueueDocument,
  AdminReviewPhotoDocument,
  ModerationDecision,
  type AdminPhotoQueueQuery,
} from '~/graphql';
import { adminRequest } from '~/features/admin/admin-client';
import { useCursorPages } from '~/features/admin/composables/use-cursor-pages';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { ref } from 'vue';

export type PhotoQueueRow = AdminPhotoQueueQuery['adminPhotoQueue']['data'][number];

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
    const result = await adminRequest(AdminPhotoQueueDocument, {
      input: { first: PAGE_SIZE, after: pages.after.value },
    });
    busy.value = false;
    loading.value = false;
    failure.value = result.failure;
    if (result.failure) {
      rows.value = [];
      return;
    }
    rows.value = result.data.adminPhotoQueue.data;
    pages.received(result.data.adminPhotoQueue.pageInfo);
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
    const result = await adminRequest(AdminReviewPhotoDocument, {
      input: { reviewId: id, decision, reason: decision === ModerationDecision.REJECT ? reason : null },
    });
    if (!result.failure) rows.value = rows.value.filter((row) => row.id !== id);
    return result.failure;
  }

  return { rows, loading, busy, failure, pages, refresh, goTo, review };
}
