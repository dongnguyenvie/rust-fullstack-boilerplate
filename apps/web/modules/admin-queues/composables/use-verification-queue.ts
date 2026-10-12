import {
  AdminReviewVerificationDocument,
  AdminVerificationQueueDocument,
  ModerationDecision,
  type AdminVerificationQueueQuery,
} from '~/graphql';
import { adminRequest, type AdminOperationError, type AdminResult } from '~/modules/admin/admin-client';
import { useCursorPages } from '~/modules/admin/composables/use-cursor-pages';

export type VerificationQueueRow = AdminVerificationQueueQuery['adminVerificationQueue']['data'][number];

const PAGE_SIZE = 20;

/** Selfie verification queue (MOD-66): oldest first; a decided request leaves the list. */
export function useVerificationQueue() {
  const rows = ref<VerificationQueueRow[]>([]);
  const loading = ref(true);
  const busy = ref(false);
  const error = ref<AdminOperationError | null>(null);
  const pages = useCursorPages();

  async function load() {
    busy.value = true;
    const result = await adminRequest(AdminVerificationQueueDocument, { input: { first: PAGE_SIZE, after: pages.after.value } });
    busy.value = false;
    loading.value = false;
    error.value = result.error;
    if (result.error) {
      rows.value = [];
      return;
    }
    rows.value = result.data.adminVerificationQueue.data;
    pages.received(result.data.adminVerificationQueue.pageInfo);
  }

  function reload() {
    pages.reset();
    return load();
  }

  function goTo(page: number) {
    pages.page.value = page;
    return load();
  }

  /** `reason` is required for a rejection (a VERIFICATION_REJECT_REASONS key). */
  async function review(id: string, decision: ModerationDecision, reason?: string): Promise<AdminResult<unknown>> {
    const result = await adminRequest(AdminReviewVerificationDocument, {
      input: { requestId: id, decision, reason: decision === ModerationDecision.REJECT ? reason : null },
    });
    if (!result.error) rows.value = rows.value.filter((row) => row.id !== id);
    return result;
  }

  return { rows, loading, busy, error, pages, reload, goTo, review };
}
