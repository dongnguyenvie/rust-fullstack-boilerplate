import { useEventListener } from '@vueuse/core';
import { myBalances, mySubscription } from '~/core/api/__generated__/member/subscriptions/subscriptions';
import type { ConsumableBalances, MySubscription } from '~/core/api/__generated__/member/models';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import { onMounted, ref } from 'vue';

/**
 * The member's plan (SUB-4). Bought in the app, so the web only reads it and
 * refetches whenever the tab regains focus: entitlements apply on their own.
 */
export function useMySubscription() {
  const subscription = ref<MySubscription | null>(null);
  const balances = ref<ConsumableBalances | null>(null);
  /** Set only while nothing is on screen; a failed refetch on focus keeps the plan already shown. */
  const loadFailure = ref<ApiFailure | null>(null);

  async function refresh() {
    try {
      subscription.value = (await mySubscription()).subscription;
      loadFailure.value = null;
    } catch (error) {
      loadFailure.value = subscription.value ? null : errorFailure(error);
      return;
    }
    // SUB-47: purchased packs; the plan stays visible if this one fails.
    try {
      balances.value = (await myBalances()).balances;
    } catch {
      // Keep the packs already shown.
    }
  }

  onMounted(refresh);
  useEventListener(window, 'focus', () => void refresh());

  return { subscription, balances, loadFailure, refresh };
}
