import { useQuery } from 'villus';
import { ReportableContactsDocument } from '~/graphql';
import { useSafety } from './use-safety';
import { computed } from 'vue';

/** SAF-13: members matched in the last 180 days, whoever ended it, minus those blocked in this tab. */
export function useReportableContacts() {
  const safety = useSafety();
  const query = useQuery({ query: ReportableContactsDocument });
  const contacts = computed(() =>
    (query.data.value?.reportableContacts.contacts ?? []).filter(
      (contact) => !safety.blocked.value.includes(contact.userId),
    ),
  );
  const loading = computed(() => query.isFetching.value && !query.data.value);

  return { contacts, loading, error: query.error, refresh: query.execute };
}
