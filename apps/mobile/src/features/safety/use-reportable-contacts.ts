import { useQuery } from 'urql';
import { ReportableContactsDocument } from '@/graphql';
import { readApiError } from '@/core/graphql';

/** SAF-13: people I matched with before, whom I can still report. */
export function useReportableContacts() {
  const [{ data, fetching, error }, refetch] = useQuery({
    query: ReportableContactsDocument,
    requestPolicy: 'cache-and-network',
  });
  return {
    contacts: data?.reportableContacts.contacts ?? null,
    loading: fetching && !data,
    refreshing: fetching && !!data,
    error: !data && error ? readApiError(error) : null,
    reload: () => refetch({ requestPolicy: 'network-only' }),
  };
}
