import {
  CloseSupportRequestDocument,
  SupportRequestStatus,
  SupportRequestsDocument,
  type SupportCategory,
  type SupportRequestFieldsFragment,
} from '~/graphql/graphql';
import { adminRequest, type AdminOperationError } from '~/modules/admin/admin-client';
import { useCursorPages } from '~/modules/admin/composables/use-cursor-pages';

export type SupportRequestRow = SupportRequestFieldsFragment;

const PAGE_SIZE = 25;

export interface SupportRequestsFilters {
  status: SupportRequestStatus | null;
  category: SupportCategory | null;
}

/** Support inbox (APP-19, APP-20): safety first, then oldest first; open tickets by default. */
export function useSupportRequests() {
  const filters = reactive<SupportRequestsFilters>({ status: SupportRequestStatus.OPEN, category: null });
  const rows = ref<SupportRequestRow[]>([]);
  const total = ref(0);
  const loading = ref(true);
  const busy = ref(false);
  const closing = ref(false);
  const error = ref<AdminOperationError | null>(null);
  const pages = useCursorPages();

  async function load() {
    busy.value = true;
    const result = await adminRequest(SupportRequestsDocument, {
      filter: { first: PAGE_SIZE, after: pages.after.value, status: filters.status, category: filters.category },
    });
    busy.value = false;
    loading.value = false;
    error.value = result.error;
    if (result.error) {
      rows.value = [];
      return;
    }
    const { nodes, totalCount, hasNextPage, endCursor } = result.data.supportRequests;
    rows.value = nodes;
    total.value = totalCount;
    pages.received({ hasNextPage, endCursor });
  }

  function search() {
    pages.reset();
    return load();
  }

  function goTo(page: number) {
    pages.page.value = page;
    return load();
  }

  /** Returns the closed ticket, or null with `error` set (`NOTE_REQUIRED`, `NO_RECIPIENT`, …). */
  async function close(id: string, note: string, replyToMember: boolean): Promise<SupportRequestRow | null> {
    closing.value = true;
    const result = await adminRequest(CloseSupportRequestDocument, { input: { id, note: note.trim() || null, replyToMember } });
    closing.value = false;
    error.value = result.error;
    if (result.error) return null;
    const closed = result.data.closeSupportRequest;
    rows.value = rows.value.map((row) => (row.id === closed.id ? closed : row));
    return closed;
  }

  return { filters, rows, total, loading, busy, closing, error, pages, search, goTo, close };
}
