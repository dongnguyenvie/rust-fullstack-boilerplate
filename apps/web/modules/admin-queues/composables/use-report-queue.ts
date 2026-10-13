import {
  AdminModerationQueueCountsDocument,
  AdminReportQueueDocument,
  type AdminModerationQueueCountsQuery,
  type AdminReportQueueQuery,
  type ReportReason,
  type ReportStatus,
} from '~/graphql';
import { adminRequest } from '~/modules/admin/admin-client';
import { useCursorPages } from '~/modules/admin/composables/use-cursor-pages';
import type { ApiFailure } from '~/modules/graphql/graphql-errors';

export type ReportQueueRow = AdminReportQueueQuery['adminReportQueue']['data'][number];
export type QueueCounts = AdminModerationQueueCountsQuery['adminModerationQueueCounts']['counts'];

const PAGE_SIZE = 25;

export interface ReportQueueFilters {
  /** null: open (`OPEN` and `IN_REVIEW`), the API's default. */
  status: ReportStatus | null;
  reason: ReportReason | null;
}

/** The queue in the API's order (MOD-31), counts per status (MOD-92). */
export async function fetchQueueCounts(): Promise<QueueCounts | null> {
  const result = await adminRequest(AdminModerationQueueCountsDocument);
  return result.failure ? null : result.data.adminModerationQueueCounts.counts;
}

/** Report queue (admin.md Screens, MOD-31): status and reason filters, cursor pages. */
export function useReportQueue(initial: Partial<ReportQueueFilters> = {}) {
  const filters = reactive<ReportQueueFilters>({ status: null, reason: null, ...initial });
  const rows = ref<ReportQueueRow[]>([]);
  const counts = ref<QueueCounts | null>(null);
  const loading = ref(true);
  const busy = ref(false);
  const failure = ref<ApiFailure | null>(null);
  const pages = useCursorPages();

  async function load() {
    busy.value = true;
    const [result, nextCounts] = await Promise.all([
      adminRequest(AdminReportQueueDocument, {
        input: { status: filters.status, reason: filters.reason, first: PAGE_SIZE, after: pages.after.value },
      }),
      fetchQueueCounts(),
    ]);
    busy.value = false;
    loading.value = false;
    counts.value = nextCounts;
    failure.value = result.failure;
    if (result.failure) {
      rows.value = [];
      return;
    }
    rows.value = result.data.adminReportQueue.data;
    pages.received(result.data.adminReportQueue.pageInfo);
  }

  function search() {
    pages.reset();
    return load();
  }

  function goTo(page: number) {
    pages.page.value = page;
    return load();
  }

  return { filters, rows, counts, loading, busy, failure, pages, search, goTo };
}

/**
 * "Next" from a report (ADM-28): the first open report in queue order, other
 * than the one just handled and not held by another moderator.
 */
export async function nextOpenReportId(
  currentId: string,
  reason: ReportReason | null,
  myAdminId: string | null,
): Promise<string | null> {
  const result = await adminRequest(AdminReportQueueDocument, { input: { status: null, reason, first: PAGE_SIZE, after: null } });
  if (result.failure) return null;
  const next = result.data.adminReportQueue.data.find(
    (row) => row.id !== currentId && (!row.claim || row.claim.moderatorId === myAdminId),
  );
  return next?.id ?? null;
}
