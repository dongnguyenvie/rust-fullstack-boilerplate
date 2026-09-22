import { useEventListener } from '@vueuse/core';
import { useQuery } from 'villus';
import { MySubscriptionDocument, type MySubscriptionQuery } from '~/graphql/graphql';

/**
 * The member's plan (SUB-4). Bought in the app, so the web only reads it and
 * refetches whenever the tab regains focus: entitlements apply on their own.
 */
export function useMySubscription() {
  const subscription = ref<MySubscriptionQuery['mySubscription'] | null>(null);
  const loadFailed = ref(false);
  const query = useQuery({ query: MySubscriptionDocument, fetchOnMount: false });

  async function load() {
    const { data, error } = await query.execute({ cachePolicy: 'network-only' });
    if (error || !data) {
      loadFailed.value = !subscription.value;
      return;
    }
    loadFailed.value = false;
    subscription.value = data.mySubscription;
  }

  onMounted(load);
  useEventListener(window, 'focus', () => void load());

  return { subscription, loadFailed, load };
}
