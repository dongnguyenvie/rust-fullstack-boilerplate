import { useSyncExternalStore } from 'react';

/** What the paywall shows for the purchase in flight; `notice` keys live under `subscriptions.notice`. */
export type PurchaseState = {
  status: 'idle' | 'purchasing' | 'verifying' | 'pending' | 'success';
  notice: { kind: 'info' | 'error'; key: string } | null;
};

const IDLE: PurchaseState = { status: 'idle', notice: null };
let state = IDLE;
const listeners = new Set<() => void>();

export const purchaseStore = {
  get: () => state,
  set(next: Partial<PurchaseState>) {
    state = { ...state, ...next };
    listeners.forEach((l) => l());
  },
  reset() {
    state = IDLE;
    listeners.forEach((l) => l());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

export function usePurchaseState(): PurchaseState {
  return useSyncExternalStore(purchaseStore.subscribe, purchaseStore.get, purchaseStore.get);
}
