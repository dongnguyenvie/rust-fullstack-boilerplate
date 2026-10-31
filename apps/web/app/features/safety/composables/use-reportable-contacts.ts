import { reportableContacts } from '~/core/api/__generated__/member/safety/safety';
import type { ReportableContact } from '~/core/api/__generated__/member/models';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import { useSafety } from './use-safety';
import { computed, onMounted, ref } from 'vue';

/** SAF-13: members matched in the last 180 days, whoever ended it, minus those blocked in this tab. */
export function useReportableContacts() {
  const safety = useSafety();
  const all = ref<ReportableContact[]>([]);
  const loaded = ref(false);
  const fetching = ref(false);
  const error = ref<ApiFailure | null>(null);
  const contacts = computed(() =>
    all.value.filter((contact) => !safety.blocked.value.includes(contact.userId)),
  );
  const loading = computed(() => fetching.value && !loaded.value);

  async function refresh() {
    fetching.value = true;
    error.value = null;
    try {
      all.value = (await reportableContacts()).contacts ?? [];
      loaded.value = true;
    } catch (e) {
      error.value = errorFailure(e);
    } finally {
      fetching.value = false;
    }
  }

  onMounted(refresh);

  return { contacts, loading, error, refresh };
}
