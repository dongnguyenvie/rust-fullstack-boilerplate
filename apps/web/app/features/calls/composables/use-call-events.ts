import { useDebounceFn, useDocumentVisibility, useEventListener } from '@vueuse/core';
import { useSubscription } from 'villus';
import { CallChangedDocument, type CallChangedSubscription } from '~/graphql';
import { getSubscriptionClient } from '~/core/graphql/subscription-client';
import { CALL_RING_MS } from '../calls-types';
import { useCalls } from './use-calls';
import { onBeforeUnmount, onMounted, watch } from 'vue';

/**
 * CHA-118: how a call reaches the web, which has no push. One `callChanged`
 * subscription, `activeCall` read on mount, after a reconnect and when the
 * tab comes back, and the ringing call dropped once its ring is over
 * (CHA-110). Called once, from `CallsListener` in the app layout.
 */
export function useCallEvents() {
  const calls = useCalls();

  useSubscription<CallChangedSubscription, null>({ query: CallChangedDocument }, ({ data }) => {
    if (data?.callChanged) calls.applyEvent(data.callChanged);
    return null;
  });

  const resync = useDebounceFn(() => void calls.sync(), 300);

  let offConnected: (() => void) | null = null;
  onMounted(() => {
    void calls.sync();
    offConnected =
      getSubscriptionClient()?.on('connected', (_socket, _payload, wasRetry) => {
        if (wasRetry) void resync();
      }) ?? null;
  });
  onBeforeUnmount(() => offConnected?.());

  useEventListener(window, 'online', () => void resync());
  const visibility = useDocumentVisibility();
  watch(visibility, (state) => {
    if (state === 'visible') void resync();
  });

  // CHA-110: the dialog drops on its own once the ring is over, even if MISSED never arrives.
  let ringTimer: ReturnType<typeof setTimeout> | null = null;
  watch(
    () => calls.incoming.value?.id,
    () => {
      if (ringTimer) clearTimeout(ringTimer);
      ringTimer = null;
      const call = calls.incoming.value;
      if (!call) return;
      // Bounded both ways, so a skewed device clock neither drops it at once nor keeps it forever.
      const left = new Date(call.createdAt).getTime() + CALL_RING_MS - Date.now();
      ringTimer = setTimeout(
        () => {
          if (calls.incoming.value?.id === call.id) calls.incoming.value = null;
        },
        Math.min(Math.max(left, 5000), CALL_RING_MS),
      );
    },
  );
  onBeforeUnmount(() => {
    if (ringTimer) clearTimeout(ringTimer);
  });
}
