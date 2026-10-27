import { AnalyticsEvent, ConsumableKind } from '@repo/core';
import { fetchProducts, initConnection, requestPurchase, type Product } from 'expo-iap';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { useClient } from 'urql';
import { sessionStore } from '@/core/session';
import { internalError, readApiError, type ApiError } from '@/core/graphql';
import { reportError, track } from '@/core/observability';
import { purchaseStore } from '../purchase-store';
import { ConsumableProductsDocument, MyBalancesDocument } from '@/graphql';

export type PackOption = {
  productId: string;
  kind: ConsumableKind;
  quantity: number;
  /** Localised store price. */
  price: string;
};

export type Balances = { superLikes: number; boosts: number };

/** SUB-42, SUB-46: pack catalog from the API, store prices, balances and the purchase call. */
export function usePacks() {
  const client = useClient();
  const [catalog, setCatalog] = useState<
    { productId: string; kind: ConsumableKind; quantity: number }[] | null
  >(null);
  const [storeProducts, setStoreProducts] = useState<Product[] | null>(null);
  const [balances, setBalances] = useState<Balances | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<ApiError | null>(null);

  const loadBalances = useCallback(async () => {
    const { data } = await client
      .query(MyBalancesDocument, {}, { requestPolicy: 'network-only' })
      .toPromise();
    if (data) setBalances(data.myBalances.balances);
  }, [client]);

  const load = useCallback(async () => {
    setStatus('loading');
    setError(null);
    const [{ data, error: failure }] = await Promise.all([
      client.query(ConsumableProductsDocument, {}, { requestPolicy: 'network-only' }).toPromise(),
      loadBalances(),
    ]);
    if (!data) {
      setError(readApiError(failure));
      return setStatus('error');
    }
    const items = data.consumableProducts.products.map((p) => ({
      productId: p.productId,
      kind: p.kind as ConsumableKind,
      quantity: p.quantity,
    }));
    setCatalog(items);
    try {
      await initConnection();
      const found = await fetchProducts({ skus: items.map((p) => p.productId), type: 'in-app' });
      const products = (found ?? []).filter((p): p is Product => p.type === 'in-app');
      setStoreProducts(products);
      if (products.length === 0) setError(internalError());
      setStatus(products.length > 0 ? 'ready' : 'error');
    } catch (e) {
      reportError(e, 'subscriptions.packs');
      setError(internalError());
      setStatus('error');
    }
  }, [client, loadBalances]);

  useEffect(() => {
    void load();
  }, [load]);

  const options = useMemo<PackOption[]>(() => {
    if (!catalog || !storeProducts) return [];
    const list: PackOption[] = [];
    for (const item of catalog) {
      const product = storeProducts.find((p) => p.id === item.productId);
      if (product) list.push({ ...item, price: product.displayPrice });
    }
    return list.sort((a, b) => a.quantity - b.quantity);
  }, [catalog, storeProducts]);

  /** Opens the store sheet; `PurchaseSync` verifies and finishes it, then `success` refreshes the balances. */
  const buy = useCallback(async (option: PackOption) => {
    const userId = sessionStore.get().member?.id;
    if (!userId) return;
    track(AnalyticsEvent.PURCHASE_STARTED, { product_id: option.productId });
    purchaseStore.set({ status: 'purchasing', notice: null });
    try {
      await requestPurchase({
        type: 'in-app',
        request:
          Platform.OS === 'ios'
            ? { apple: { sku: option.productId, appAccountToken: userId } }
            : { google: { skus: [option.productId], obfuscatedAccountId: userId } },
      });
    } catch {
      // The error listener in `PurchaseSync` reports it (cancel stays silent).
      if (purchaseStore.get().status === 'purchasing') purchaseStore.set({ status: 'idle' });
    }
  }, []);

  return { options, balances, status, error, reload: load, refreshBalances: loadBalances, buy };
}
