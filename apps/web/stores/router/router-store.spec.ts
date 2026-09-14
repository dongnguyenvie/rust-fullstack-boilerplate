import { beforeEach, describe, expect, it } from '@jest/globals';
import { createPinia, setActivePinia } from 'pinia';
import { useRouterStore } from './router-store';

describe('router store query params', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('sets, merges, removes, and resets shared query params', () => {
    const store = useRouterStore();

    store.setQueryParams({ page: 2, status: 'open' });
    expect(store.queryParams).toEqual({ page: 2, status: 'open' });

    store.mergeQueryParams({ page: 3, selected: true });
    expect(store.queryParams).toEqual({ page: 3, status: 'open', selected: true });

    store.removeQueryParams('status', 'selected');
    expect(store.queryParams).toEqual({ page: 3 });

    store.resetQueryParams();
    expect(store.queryParams).toEqual({});
  });
});
