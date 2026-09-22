import { AnalyticsEvent } from '@repo/core';
import { fetchProducts, initConnection, requestPurchase, type ProductSubscription } from 'expo-iap';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { useClient } from 'urql';
import { sessionStore } from '@/features/session';
import type { SubscriptionProductsQuery as ProductsResult } from '@/graphql/graphql';
import { track } from '@/lib/observability';
import { purchaseStore } from './purchase-store';
import { SubscriptionProductsQuery } from './subscriptions.graphql';

export type Tier = 'PLUS' | 'GOLD';

export type PaywallOption = {
  productId: string;
  plan: Tier;
  periodMonths: number;
  /** Localised store price for the whole period. */
  price: string;
  /** Localised per-month price, when the store gave a number. */
  perMonth: string | null;
  bestValue: boolean;
  offerToken?: string;
};

type Catalog = ProductsResult['subscriptionProducts'];

function perMonth(product: ProductSubscription, months: number): string | null {
  if (product.price == null || !product.currency || months <= 1) return null;
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: product.currency }).format(product.price / months);
  } catch {
    return null;
  }
}

/** Catalog from the API, localised prices from the store (SUB-5), and the purchase call (SUB-6, SUB-9). */
export function usePaywall() {
  const client = useClient();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [storeProducts, setStoreProducts] = useState<ProductSubscription[] | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const load = useCallback(async () => {
    setStatus('loading');
    const { data } = await client.query(SubscriptionProductsQuery, {}, { requestPolicy: 'network-only' }).toPromise();
    if (!data) return setStatus('error');
    setCatalog(data.subscriptionProducts);
    try {
      await initConnection();
      const found = await fetchProducts({ skus: data.subscriptionProducts.map((p) => p.productId), type: 'subs' });
      const subs = (found ?? []).filter((p): p is ProductSubscription => p.type === 'subs');
      setStoreProducts(subs);
      setStatus(subs.length > 0 ? 'ready' : 'error');
    } catch {
      setStatus('error');
    }
  }, [client]);

  useEffect(() => {
    void load();
  }, [load]);

  const options = useMemo<PaywallOption[]>(() => {
    if (!catalog || !storeProducts) return [];
    const list: PaywallOption[] = [];
    for (const item of catalog) {
      const product = storeProducts.find((p) => p.id === item.productId);
      if (!product) continue;
      const offer = 'subscriptionOffers' in product ? product.subscriptionOffers?.find((o) => o.offerTokenAndroid) : undefined;
      list.push({
        productId: item.productId,
        plan: item.plan as Tier,
        periodMonths: item.periodMonths,
        price: product.displayPrice,
        perMonth: perMonth(product, item.periodMonths),
        bestValue: false,
        offerToken: offer?.offerTokenAndroid ?? undefined,
      });
    }
    list.sort((a, b) => a.periodMonths - b.periodMonths);
    // Best value: the longest period of each tier.
    for (const tier of ['PLUS', 'GOLD'] as const) {
      const longest = list.filter((o) => o.plan === tier).at(-1);
      if (longest && list.filter((o) => o.plan === tier).length > 1) longest.bestValue = true;
    }
    return list;
  }, [catalog, storeProducts]);

  /** Opens the store sheet; the outcome arrives through `PurchaseSync`. */
  const buy = useCallback(async (option: PaywallOption) => {
    const userId = sessionStore.getState().member?.id;
    if (!userId) return;
    track(AnalyticsEvent.PURCHASE_STARTED, { product_id: option.productId });
    purchaseStore.set({ status: 'purchasing', notice: null });
    try {
      await requestPurchase({
        type: 'subs',
        request:
          Platform.OS === 'ios'
            ? { apple: { sku: option.productId, appAccountToken: userId } }
            : {
                google: {
                  skus: [option.productId],
                  obfuscatedAccountId: userId,
                  subscriptionOffers: option.offerToken ? [{ sku: option.productId, offerToken: option.offerToken }] : undefined,
                },
              },
      });
    } catch {
      // The error listener in `PurchaseSync` reports it (cancel stays silent).
      if (purchaseStore.get().status === 'purchasing') purchaseStore.set({ status: 'idle' });
    }
  }, []);

  return { options, status, reload: load, buy };
}
