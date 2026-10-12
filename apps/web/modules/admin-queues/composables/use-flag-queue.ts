import { AdminDismissFlagDocument, AdminFlagQueueDocument, type AdminFlagQueueQuery, type UserFlagType } from '~/graphql';
import { adminRequest, type AdminOperationError, type AdminResult } from '~/modules/admin/admin-client';
import { useCursorPages } from '~/modules/admin/composables/use-cursor-pages';

export type FlagQueueRow = AdminFlagQueueQuery['adminFlagQueue']['data'][number];

const PAGE_SIZE = 25;

/** Flags queue (MOD-39): unresolved automatic flags, urgent first; a dismissed flag leaves the list. */
export function useFlagQueue(initialType: UserFlagType | null) {
  const type = ref<UserFlagType | null>(initialType);
  const rows = ref<FlagQueueRow[]>([]);
  const loading = ref(true);
  const busy = ref(false);
  const error = ref<AdminOperationError | null>(null);
  const pages = useCursorPages();

  async function load() {
    busy.value = true;
    const result = await adminRequest(AdminFlagQueueDocument, { input: { type: type.value, first: PAGE_SIZE, after: pages.after.value } });
    busy.value = false;
    loading.value = false;
    error.value = result.error;
    if (result.error) {
      rows.value = [];
      return;
    }
    rows.value = result.data.adminFlagQueue.data;
    pages.received(result.data.adminFlagQueue.pageInfo);
  }

  function reload() {
    pages.reset();
    return load();
  }

  function goTo(page: number) {
    pages.page.value = page;
    return load();
  }

  async function dismiss(id: string): Promise<AdminResult<unknown>> {
    const result = await adminRequest(AdminDismissFlagDocument, { input: { id } });
    if (!result.error) rows.value = rows.value.filter((row) => row.id !== id);
    return result;
  }

  return { type, rows, loading, busy, error, pages, reload, goTo, dismiss };
}
