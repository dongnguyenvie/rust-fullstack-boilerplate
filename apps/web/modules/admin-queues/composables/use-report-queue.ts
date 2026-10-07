import {
  AdminQueueCountsDocument,
  AdminReportQueueDocument,
  type AdminQueueCountsQuery,
  type AdminReportQueueQuery,
  type ReportReason,
  type ReportStatus,
} from '~/graphql/graphql';
import { adminRequest, type AdminOperationError } from '~/modules/admin/admin-client';
import { useCursorPages } from '~/modules/admin/composables/use-cursor-pages';

export type ReportQueueRow = AdminReportQueueQuery['reportQueue']['data'][number];
export type QueueCounts = AdminQueueCountsQuery['moderationQueueCounts'];

const PAGE_SIZE = 25;

export interface ReportQueueFilters {
  /** null: open (`OPEN` and `IN_REVIEW`), the API's default. */
  status: ReportStatus | null;
  reason: ReportReason | null;
}

/** The queue in the API's order (MOD-31), counts per status (MOD-92). */
export async function fetchQueueCounts(): Promise<QueueCounts | null> {
  const result = await adminRequest(AdminQueueCountsDocument);
  return result.error ? null : result.data.moderationQueueCounts;
}

/** Report queue (admin.md Screens, MOD-31): status and reason filters, cursor pages. */
export function useReportQueue(initial: Partial<ReportQueueFilters> = {}) {
  const filters = reactive<ReportQueueFilters>({ status: null, reason: null, ...initial });
  const rows = ref<ReportQueueRow[]>([]);
  const counts = ref<QueueCounts | null>(null);
  const loading = ref(true);
  const busy = ref(false);
  const error = ref<AdminOperationError | null>(null);
  const pages = useCursorPages();

  async function load() {
    busy.value = true;
    const [result, nextCounts] = await Promise.all([
      adminRequest(AdminReportQueueDocument, {
        status: filters.status,
        reason: filters.reason,
        first: PAGE_SIZE,
        after: pages.after.value,
      }),
      fetchQueueCounts(),
    ]);
    busy.value = false;
    loading.value = false;
    counts.value = nextCounts;
    error.value = result.error;
    if (result.error) {
      rows.value = [];
      return;
    }
    rows.value = result.data.reportQueue.data;
    pages.received(result.data.reportQueue.pageInfo);
  }

  function search() {
    pages.reset();
    return load();
  }

  function goTo(page: number) {
    pages.page.value = page;
    return load();
  }

  return { filters, rows, counts, loading, busy, error, pages, search, goTo };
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
  const result = await adminRequest(AdminReportQueueDocument, { status: null, reason, first: PAGE_SIZE, after: null });
  if (result.error) return null;
  const next = result.data.reportQueue.data.find(
    (row) => row.id !== currentId && (!row.claim || row.claim.moderatorId === myAdminId),
  );
  return next?.id ?? null;
}
