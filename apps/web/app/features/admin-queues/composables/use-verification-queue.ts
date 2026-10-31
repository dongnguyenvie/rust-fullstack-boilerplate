import { ModerationDecision } from '@repo/core';
import {
  adminReviewVerification,
  adminVerificationQueue,
} from '~/core/api/__generated__/admin/admin-moderation/admin-moderation';
import type {
  ReviewVerificationInputBodyDecision,
  ReviewVerificationInputBodyReason,
  VerificationItem,
} from '~/core/api/__generated__/admin/models';
import { adminCall, useCursorPages } from '~/features/admin';
import type { ApiFailure } from '~/core/api/api-errors';
import { ref } from 'vue';

export type VerificationQueueRow = VerificationItem;

const PAGE_SIZE = 20;

/** Selfie verification queue (MOD-66): oldest first; a decided request leaves the list. */
export function useVerificationQueue() {
  const rows = ref<VerificationQueueRow[]>([]);
  const loading = ref(true);
  const busy = ref(false);
  const failure = ref<ApiFailure | null>(null);
  const pages = useCursorPages();

  async function load() {
    busy.value = true;
    const result = await adminCall(() =>
      adminVerificationQueue({
        first: PAGE_SIZE,
        ...(pages.after.value ? { after: pages.after.value } : {}),
      }),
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

  /** `reason` is required for a rejection (a VERIFICATION_REJECT_REASONS key). */
  async function review(
    id: string,
    decision: ModerationDecision,
    reason?: string,
  ): Promise<ApiFailure | null> {
    const result = await adminCall(() =>
      adminReviewVerification(id, {
        decision: decision as ReviewVerificationInputBodyDecision,
        ...(decision === ModerationDecision.REJECT && reason
          ? { reason: reason as ReviewVerificationInputBodyReason }
          : {}),
      }),
    );
    if (!result.failure) rows.value = rows.value.filter((row) => row.id !== id);
    return result.failure;
  }

  return { rows, loading, busy, failure, pages, refresh, goTo, review };
}
