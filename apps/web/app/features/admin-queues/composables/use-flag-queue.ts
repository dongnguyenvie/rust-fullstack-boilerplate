import {
  AdminDismissFlagDocument,
  AdminFlagQueueDocument,
  type AdminFlagQueueQuery,
  type UserFlagType,
} from '~/graphql';
import { adminRequest } from '~/features/admin/admin-client';
import { useCursorPages } from '~/features/admin/composables/use-cursor-pages';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { ref } from 'vue';

export type FlagQueueRow = AdminFlagQueueQuery['adminFlagQueue']['data'][number];

const PAGE_SIZE = 25;

/** Flags queue (MOD-39): unresolved automatic flags, urgent first; a dismissed flag leaves the list. */
export function useFlagQueue(initialType: UserFlagType | null) {
  const type = ref<UserFlagType | null>(initialType);
  const rows = ref<FlagQueueRow[]>([]);
  const loading = ref(true);
  const busy = ref(false);
  const failure = ref<ApiFailure | null>(null);
  const pages = useCursorPages();

  async function load() {
    busy.value = true;
    const result = await adminRequest(AdminFlagQueueDocument, {
      input: { type: type.value, first: PAGE_SIZE, after: pages.after.value },
    });
    busy.value = false;
    loading.value = false;
    failure.value = result.failure;
    if (result.failure) {
      rows.value = [];
      return;
    }
    rows.value = result.data.adminFlagQueue.data;
    pages.received(result.data.adminFlagQueue.pageInfo);
  }

  function refresh() {
    pages.reset();
    return load();
  }

  function goTo(page: number) {
    pages.page.value = page;
    return load();
  }

  async function dismiss(id: string): Promise<ApiFailure | null> {
    const result = await adminRequest(AdminDismissFlagDocument, { input: { id } });
    if (!result.failure) rows.value = rows.value.filter((row) => row.id !== id);
    return result.failure;
  }

  return { type, rows, loading, busy, failure, pages, refresh, goTo, dismiss };
}
