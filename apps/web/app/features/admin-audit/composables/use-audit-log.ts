import { AdminAuditLogDocument, type AdminAuditLogInput, type AdminAuditLogQuery } from '~/graphql';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { adminRequest } from '../../admin/admin-client';
import { useCursorPages } from '~/features/admin/composables/use-cursor-pages';
import { reactive, ref } from 'vue';

export type AuditLogRow = AdminAuditLogQuery['adminAuditLog']['data'][number];

const PAGE_SIZE = 50;

export interface AuditLogFilters {
  actorId: string;
  targetUserId: string;
  action: string | null;
  /** `YYYY-MM-DD` from the date inputs, read as whole local days. */
  from: string;
  to: string;
}

function startOfDay(date: string): string | null {
  return date ? new Date(`${date}T00:00:00`).toISOString() : null;
}

function endOfDay(date: string): string | null {
  return date ? new Date(`${date}T23:59:59.999`).toISOString() : null;
}

/** Audit log (admin.md Audit log): newest first, 50 per page. */
export function useAuditLog(initial: Partial<AuditLogFilters> = {}) {
  const filters = reactive<AuditLogFilters>({
    actorId: '',
    targetUserId: '',
    action: null,
    from: '',
    to: '',
    ...initial,
  });
  const rows = ref<AuditLogRow[]>([]);
  const loading = ref(true);
  const busy = ref(false);
  const failure = ref<ApiFailure | null>(null);
  const pages = useCursorPages();

  async function load() {
    busy.value = true;
    const input: AdminAuditLogInput = {
      first: PAGE_SIZE,
      after: pages.after.value,
      actorId: filters.actorId.trim() || null,
      targetUserId: filters.targetUserId.trim() || null,
      action: filters.action,
      from: startOfDay(filters.from),
      to: endOfDay(filters.to),
    };
    const result = await adminRequest(AdminAuditLogDocument, { input });
    busy.value = false;
    loading.value = false;
    failure.value = result.failure;
    if (result.failure) {
      rows.value = [];
      return;
    }
    rows.value = result.data.adminAuditLog.data;
    pages.received(result.data.adminAuditLog.pageInfo);
  }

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
