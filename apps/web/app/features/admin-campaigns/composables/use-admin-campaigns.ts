import { AdminCampaignsDocument, type AdminCampaignFieldsFragment } from '~/graphql';
import { adminRequest } from '~/features/admin/admin-client';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { ref } from 'vue';

export type AdminCampaignRow = AdminCampaignFieldsFragment;

const endCursorOf = (pageInfo?: { hasNextPage: boolean; endCursor?: string | null }) =>
  pageInfo?.hasNextPage ? (pageInfo.endCursor ?? null) : null;

/** ADM-34: campaigns newest first, 25 at a time with "Load more". */
export function useAdminCampaigns() {
  const rows = ref<AdminCampaignRow[]>([]);
  const nextCursor = ref<string | null>(null);
  const loading = ref(false);
  const loadingMore = ref(false);
  const failure = ref<ApiFailure | null>(null);

  async function refresh() {
    loading.value = true;
    const result = await adminRequest(AdminCampaignsDocument, { input: { first: 25 } });
    loading.value = false;
    failure.value = result.failure;
    rows.value = result.data?.adminCampaigns.data ?? [];
    nextCursor.value = endCursorOf(result.data?.adminCampaigns.pageInfo);
  }

  async function loadMore() {
    if (!nextCursor.value) return;
    loadingMore.value = true;
    const result = await adminRequest(AdminCampaignsDocument, {
      input: { first: 25, after: nextCursor.value },
    });
    loadingMore.value = false;
    if (result.failure) {
      failure.value = result.failure;
      return;
    }
    rows.value = [...rows.value, ...result.data.adminCampaigns.data];
    nextCursor.value = endCursorOf(result.data.adminCampaigns.pageInfo);
  }

  return { rows, nextCursor, loading, loadingMore, failure, refresh, loadMore };
}
