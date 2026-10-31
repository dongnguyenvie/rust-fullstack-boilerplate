import { readApiError } from '@/core/api';
import { useReportableContacts as useReportableContactsQuery } from '@/core/api/__generated__/safety/safety';

/** SAF-13: people I matched with before, whom I can still report. */
export function useReportableContacts() {
  const q = useReportableContactsQuery();
  return {
    contacts: q.data ? (q.data.contacts ?? []) : null,
    loading: q.isPending,
    refreshing: q.isFetching && !!q.data,
    error: !q.data && q.error ? readApiError(q.error) : null,
    reload: async () => {
      await q.refetch();
    },
  };
}
