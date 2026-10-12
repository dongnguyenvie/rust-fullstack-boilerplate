import { AdminPhotoQueueDocument, AdminReviewPhotoDocument, ModerationDecision, type AdminPhotoQueueQuery } from '~/graphql';
import { adminRequest, type AdminOperationError, type AdminResult } from '~/modules/admin/admin-client';
import { useCursorPages } from '~/modules/admin/composables/use-cursor-pages';

export type PhotoQueueRow = AdminPhotoQueueQuery['adminPhotoQueue']['data'][number];

const PAGE_SIZE = 48;

/** Photo queue (MOD-14): urgent first, then oldest; a decided photo leaves the grid. */
export function usePhotoQueue() {
  const rows = ref<PhotoQueueRow[]>([]);
  const loading = ref(true);
  const busy = ref(false);
  const error = ref<AdminOperationError | null>(null);
  const pages = useCursorPages();

  async function load() {
    busy.value = true;
    const result = await adminRequest(AdminPhotoQueueDocument, { input: { first: PAGE_SIZE, after: pages.after.value } });
    busy.value = false;
    loading.value = false;
    error.value = result.error;
    if (result.error) {
      rows.value = [];
      return;
    }
    rows.value = result.data.adminPhotoQueue.data;
    pages.received(result.data.adminPhotoQueue.pageInfo);
  }

  function reload() {
    pages.reset();
    return load();
  }

  function goTo(page: number) {
    pages.page.value = page;
    return load();
  }

  /** `reason` is required for a rejection (a PHOTO_REJECT_REASONS key). */
  async function review(id: string, decision: ModerationDecision, reason?: string): Promise<AdminResult<unknown>> {
    const result = await adminRequest(AdminReviewPhotoDocument, {
      input: { reviewId: id, decision, reason: decision === ModerationDecision.REJECT ? reason : null },
    });
    if (!result.error) rows.value = rows.value.filter((row) => row.id !== id);
    return result;
  }

  return { rows, loading, busy, error, pages, reload, goTo, review };
}
