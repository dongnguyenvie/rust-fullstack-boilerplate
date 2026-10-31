import { dismissBoostSummary, myBoost } from '~/core/api/__generated__/member/discovery/discovery';
import type { BoostStatus } from '~/core/api/__generated__/member/models';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import { onMounted, ref } from 'vue';

/** DIS-107: my running Boost, or the summary of the last one until dismissed. */
export function useBoost() {
  const boost = ref<BoostStatus | null>(null);
  const dismissing = ref(false);

  async function refresh() {
    try {
      boost.value = (await myBoost()).boost ?? null;
    } catch {
      // The strip stays as it was; the next refresh (focus, interval) tries again.
    }
  }

  async function dismiss(): Promise<ApiFailure | null> {
    const id = boost.value?.summary?.id;
    if (!id) return null;
    dismissing.value = true;
    try {
      boost.value = (await dismissBoostSummary({ id })).boost ?? null;
      return null;
    } catch (error) {
      return errorFailure(error);
    } finally {
      dismissing.value = false;
    }
  }

  onMounted(refresh);

  return { boost, refresh, dismiss, dismissing };
}
