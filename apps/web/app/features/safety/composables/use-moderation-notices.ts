import { useEventListener } from '@vueuse/core';
import { useMutation, useQuery } from 'villus';
import {
  AcknowledgeModerationNoticeDocument,
  MyModerationNoticesDocument,
  type MyModerationNoticesQuery,
} from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { computed, onMounted, ref } from 'vue';

/**
 * MOD-36..38: the member's unacknowledged moderator warnings, checked on
 * mount and whenever the tab regains focus; `current` is the one to show.
 */
export function useModerationNotices() {
  const notices = ref<MyModerationNoticesQuery['myModerationNotices']['notices']>([]);
  const query = useQuery({ query: MyModerationNoticesDocument, fetchOnMount: false });
  const acknowledgeMutation = useMutation(AcknowledgeModerationNoticeDocument);

  async function load() {
    if (query.isFetching.value) return;
    const { data, error } = await query.execute();
    // A failed check keeps what is shown; the next focus retries.
    if (!error && data) notices.value = data.myModerationNotices.notices;
  }

  onMounted(load);
  useEventListener(window, 'focus', () => void load());

  const current = computed(() => notices.value[0] ?? null);

  /** "I understand" on `current`; it leaves the queue once the API has it. */
  async function acknowledge(): Promise<ApiFailure | null> {
    const notice = current.value;
    if (!notice || acknowledgeMutation.isFetching.value) return null;
    const { error } = await acknowledgeMutation.execute({ input: { id: notice.id } });
    if (error) return operationFailure(error);
    notices.value = notices.value.filter((n) => n.id !== notice.id);
    return null;
  }

  return { current, acknowledging: acknowledgeMutation.isFetching, acknowledge };
}
