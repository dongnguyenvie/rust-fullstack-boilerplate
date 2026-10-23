import {
  AdminAppealQueueDocument,
  AdminDecideBanAppealDocument,
  AppealStatus,
  type AdminAppealQueueQuery,
  type AppealDecision,
} from '~/graphql';
import { adminRequest } from '~/features/admin/admin-client';
import { useCursorPages } from '~/features/admin/composables/use-cursor-pages';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { ref, watch } from 'vue';

export type AppealQueueRow = AdminAppealQueueQuery['adminAppealQueue']['data'][number];

const PAGE_SIZE = 20;

/** Appeal queue (MOD-84): pending oldest first; decided ones newest first. A decided appeal leaves the pending list. */
export function useAppealQueue() {
  const status = ref<AppealStatus>(AppealStatus.PENDING);
  const rows = ref<AppealQueueRow[]>([]);
  const loading = ref(true);
  const busy = ref(false);
  const failure = ref<ApiFailure | null>(null);
  const pages = useCursorPages();

  async function load() {
    busy.value = true;
    const result = await adminRequest(AdminAppealQueueDocument, {
      input: { status: status.value, first: PAGE_SIZE, after: pages.after.value },
    });
    busy.value = false;
    loading.value = false;
    failure.value = result.failure;
    if (result.failure) {
      rows.value = [];
      return;
    }
    rows.value = result.data.adminAppealQueue.data;
    pages.received(result.data.adminAppealQueue.pageInfo);
  }

  function refresh() {
    pages.reset();
    return load();
  }

  function goTo(page: number) {
    pages.page.value = page;
    return load();
  }

  async function decide(id: string, decision: AppealDecision, note: string): Promise<ApiFailure | null> {
    const result = await adminRequest(AdminDecideBanAppealDocument, {
      input: { appealId: id, decision, note },
    });
    if (!result.failure) rows.value = rows.value.filter((row) => row.id !== id);
    return result.failure;
  }

  watch(status, () => void refresh());

  return { status, rows, loading, busy, failure, pages, refresh, goTo, decide };
}
