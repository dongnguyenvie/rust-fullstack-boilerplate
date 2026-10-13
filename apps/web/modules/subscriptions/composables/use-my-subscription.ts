import { useEventListener } from '@vueuse/core';
import { useQuery } from 'villus';
import { MyBalancesDocument, MySubscriptionDocument, type MyBalancesQuery, type MySubscriptionQuery } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/modules/graphql/graphql-errors';

/**
 * The member's plan (SUB-4). Bought in the app, so the web only reads it and
 * refetches whenever the tab regains focus: entitlements apply on their own.
 */
export function useMySubscription() {
  const subscription = ref<MySubscriptionQuery['mySubscription']['subscription'] | null>(null);
  const balances = ref<MyBalancesQuery['myBalances']['balances'] | null>(null);
  /** Set only while nothing is on screen; a failed refetch on focus keeps the plan already shown. */
  const loadFailure = ref<ApiFailure | null>(null);
  const query = useQuery({ query: MySubscriptionDocument, fetchOnMount: false });
  const balancesQuery = useQuery({ query: MyBalancesDocument, fetchOnMount: false });

  async function load() {
    const { data, error } = await query.execute({ cachePolicy: 'network-only' });
    if (error || !data) {
      loadFailure.value = subscription.value ? null : operationFailure(error);
      return;
    }
    loadFailure.value = null;
    subscription.value = data.mySubscription.subscription;
    // SUB-47: purchased packs; the plan stays visible if this one fails.
    const packs = await balancesQuery.execute({ cachePolicy: 'network-only' });
    if (packs.data) balances.value = packs.data.myBalances.balances;
  }

  onMounted(load);
  useEventListener(window, 'focus', () => void load());

  return { subscription, balances, loadFailure, load };
}
