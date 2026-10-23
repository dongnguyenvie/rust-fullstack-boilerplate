import {
  AdminUsersDocument,
  type AdminUsersInput,
  type AdminUsersQuery,
  type MemberStatus,
  type SubscriptionTier,
} from '~/graphql';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { adminRequest } from '../../admin/admin-client';
import { useCursorPages } from '~/features/admin/composables/use-cursor-pages';
import { reactive, ref } from 'vue';

export type AdminUserRow = AdminUsersQuery['adminUsers']['data'][number];

/** ADM-10: 25 per page, newest first. */
const PAGE_SIZE = 25;

export interface AdminUsersFilters {
  query: string;
  status: MemberStatus | null;
  tier: SubscriptionTier | null;
  flagged: boolean;
  hasOpenReport: boolean;
}

/**
 * Member search (ADM-8..10). Searching by email or Google/Apple subject
 * without `user:read_private` answers `FORBIDDEN`, shown as the error.
 */
export function useAdminUsers() {
  const filters = reactive<AdminUsersFilters>({
    query: '',
    status: null,
    tier: null,
    flagged: false,
    hasOpenReport: false,
  });
  const rows = ref<AdminUserRow[]>([]);
  const loading = ref(true);
  const busy = ref(false);
  const failure = ref<ApiFailure | null>(null);
  const pages = useCursorPages();

  async function load() {
    busy.value = true;
    const input: AdminUsersInput = {
      first: PAGE_SIZE,
      after: pages.after.value,
      query: filters.query.trim() || null,
      status: filters.status,
      tier: filters.tier,
      flagged: filters.flagged || null,
      hasOpenReport: filters.hasOpenReport || null,
    };
    const result = await adminRequest(AdminUsersDocument, { input });
    busy.value = false;
    loading.value = false;
    failure.value = result.failure;
    if (result.failure) {
      rows.value = [];
      return;
    }
    rows.value = result.data.adminUsers.data;
    pages.received(result.data.adminUsers.pageInfo);
  }

  /** New filters start again from page 1. */
  function search() {
    pages.reset();
    return load();
  }

  function goTo(page: number) {
    pages.page.value = page;
    return load();
  }

  return { filters, rows, loading, busy, failure, pages, search, goTo };
}
