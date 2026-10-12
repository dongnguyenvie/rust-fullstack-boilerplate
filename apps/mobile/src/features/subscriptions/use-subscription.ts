import { getAvailablePurchases, restorePurchases as syncStorePurchases } from 'expo-iap';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { useClient } from 'urql';
import { SubscriptionStore } from '@repo/core';
import { readApiError } from '@/lib/graphql';
import { MySubscriptionDocument, RestorePurchasesDocument } from '@/graphql';
import type { MySubscriptionQuery } from '@/graphql';
import { reportError } from '@/lib/observability';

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
  const [restoring, setRestoring] = useState(false);

  const refresh = useCallback(async () => {
    const { data } = await client.query(MySubscriptionDocument, {}, { requestPolicy: 'network-only' }).toPromise();
    if (data) {
      setSubscription(data.mySubscription.subscription);
      setStatus('ready');
    } else {
      setStatus((s) => (s === 'ready' ? s : 'error'));
    }
  }, [client]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  /** Re-runs verification for what the store reports; `none` means the store had nothing to restore. */
  const restore = useCallback(async (): Promise<'restored' | 'none' | 'failed'> => {
    setRestoring(true);
    try {
      await syncStorePurchases().catch((e) => reportError(e, 'subscriptions.restore'));
      const owned = await getAvailablePurchases();
      const tokens = owned.map((p) => p.purchaseToken).filter((t): t is string => Boolean(t));
      if (tokens.length === 0) return 'none';
      const ios = Platform.OS === 'ios';
      const { data, error } = await client
        .mutation(RestorePurchasesDocument, {
          input: ios ? { store: SubscriptionStore.APP_STORE, signedTransactions: tokens } : { store: SubscriptionStore.PLAY_STORE, purchaseTokens: tokens },
        })
        .toPromise();
      if (!data) return error && readApiError(error).code === 'INVALID_PURCHASE' ? 'none' : 'failed';
      await refresh();
      return 'restored';
    } catch (e) {
      reportError(e, 'subscriptions.restore');
      return 'failed';
    } finally {
      setRestoring(false);
    }
  }, [client, refresh]);

  const manage = useCallback(() => Linking.openURL(subscription?.managementUrl ?? STORE_PAGE), [subscription?.managementUrl]);

  return { subscription, status, restoring, refresh, restore, manage };
}
