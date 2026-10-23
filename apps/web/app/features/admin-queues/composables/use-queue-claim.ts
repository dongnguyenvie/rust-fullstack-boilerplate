import { ErrorCode } from '@repo/core';
import {
  AdminClaimQueueItemDocument,
  AdminReleaseQueueItemDocument,
  type QueueClaimFieldsFragment,
  type QueueItemType,
} from '~/graphql';
import { adminRequest } from '~/features/admin/admin-client';
import type { ApiFailure } from '~/core/graphql/graphql-errors';
import { type MaybeRefOrGetter, onBeforeUnmount, onMounted, ref, toValue, watch } from 'vue';
import { setInterval } from '#imports';

/** Re-claim well inside the 30-minute lock (MOD-12a) while the tab is visible; an idle tab lets it lapse. */
const REFRESH_MS = 10 * 60 * 1000;

/**
 * Holds the MOD-12 claim on the item that is open: claims on open, refreshes
 * while the tab is visible, releases on leave. `heldBy` is the other
 * moderator's claim when `CLAIMED` came back; deciding is then refused.
 */
export function useQueueClaim(type: QueueItemType, id: MaybeRefOrGetter<string | null>) {
  const claim = ref<QueueClaimFieldsFragment | null>(null);
  const heldBy = ref<QueueClaimFieldsFragment | null>(null);
  const failure = ref<ApiFailure | null>(null);
  let timer: ReturnType<typeof setInterval> | null = null;

  async function take() {
    const itemId = toValue(id);
    if (!itemId) return;
    const result = await adminRequest(AdminClaimQueueItemDocument, { input: { type, id: itemId } });
    if (itemId !== toValue(id)) return;
    if (result.failure) {
      claim.value = null;
      heldBy.value =
        result.failure.code === ErrorCode.CLAIMED
          ? ((result.failure.extras.claim as QueueClaimFieldsFragment | null) ?? null)
          : null;
      failure.value = result.failure.code === ErrorCode.CLAIMED ? null : result.failure;
      return;
    }
    claim.value = result.data.adminClaimQueueItem.claim;
    heldBy.value = null;
    failure.value = null;
  }

  function release(itemId: string | null) {
    if (!itemId || claim.value?.itemId !== itemId) return;
    claim.value = null;
    void adminRequest(AdminReleaseQueueItemDocument, { input: { type, id: itemId } });
  }

  function onVisible() {
    if (document.visibilityState === 'visible') void take();
  }

  watch(
    () => toValue(id),
    (next, previous) => {
      release(previous ?? null);
      heldBy.value = null;
      void take();
    },
    { immediate: true },
  );

  onMounted(() => {
    timer = setInterval(() => {
      if (document.visibilityState === 'visible') void take();
    }, REFRESH_MS);
    document.addEventListener('visibilitychange', onVisible);
  });

  onBeforeUnmount(() => {
    if (timer) clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
    release(toValue(id));
  });

  /** A decision ends the claim on the server (MOD-12a); forget it so leaving does not release twice. */
  function forget() {
    claim.value = null;
  }

  return { claim, heldBy, failure, take, forget };
}
