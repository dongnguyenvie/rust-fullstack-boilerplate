import { getAvailablePurchases, restorePurchases as syncStorePurchases } from 'expo-iap';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { useClient } from 'urql';
import { SubscriptionStore } from '@repo/core';
import {
  fail,
  internalError,
  ok,
  readApiError,
  usePending,
  type ApiError,
  type Result,
} from '@/core/graphql';
import { MySubscriptionDocument, RestorePurchasesDocument } from '@/graphql';
import type { MySubscriptionQuery } from '@/graphql';
import { reportError } from '@/core/observability';

export type MySubscription = MySubscriptionQuery['mySubscription']['subscription'];

const STORE_PAGE = Platform.select({
  ios: 'https://apps.apple.com/account/subscriptions',
  default: 'https://play.google.com/store/account/subscriptions',
});

/** The member's plan (SUB-4) for the settings screen, plus restore (SUB-10) and the store's manage page. */
export function useMySubscription() {
  const client = useClient();
  const [subscription, setSubscription] = useState<MySubscription | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<ApiError | null>(null);
  const { pending, track } = usePending();

  const refresh = useCallback(async () => {
    const { data, error: failure } = await client
      .query(MySubscriptionDocument, {}, { requestPolicy: 'network-only' })
      .toPromise();
    if (data) {
      setSubscription(data.mySubscription.subscription);
      setError(null);
      setStatus('ready');
    } else {
      setError(readApiError(failure));
      setStatus((s) => (s === 'ready' ? s : 'error'));
    }
  }, [client]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  /** Re-runs verification for what the store reports; `none` means the store had nothing to restore. */
  const restore = useCallback(
    (): Promise<Result<'restored' | 'none'>> =>
      track(async () => {
        try {
          await syncStorePurchases().catch((e) => reportError(e, 'subscriptions.restore'));
          const owned = await getAvailablePurchases();
          const tokens = owned.map((p) => p.purchaseToken).filter((t): t is string => Boolean(t));
          if (tokens.length === 0) return ok('none');
          const ios = Platform.OS === 'ios';
          const { data, error } = await client
            .mutation(RestorePurchasesDocument, {
              input: ios
                ? { store: SubscriptionStore.APP_STORE, signedTransactions: tokens }
                : { store: SubscriptionStore.PLAY_STORE, purchaseTokens: tokens },
            })
            .toPromise();
          if (!data) {
            const failure = readApiError(error);
            return failure.code === 'INVALID_PURCHASE' ? ok('none') : fail(failure);
          }
          await refresh();
          return ok('restored');
        } catch (e) {
          reportError(e, 'subscriptions.restore');
          return fail(internalError());
        }
      }),
    [client, refresh, track],
  );

  const manage = useCallback(
    () => Linking.openURL(subscription?.managementUrl ?? STORE_PAGE),
    [subscription?.managementUrl],
  );

  return { subscription, status, error, pending, reload: refresh, restore, manage };
}
