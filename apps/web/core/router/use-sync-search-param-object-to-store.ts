import { isEqual } from 'lodash-es';
import { storeToRefs } from 'pinia';
import { computed, onScopeDispose, watch } from 'vue';
import type { LocationQueryRaw } from 'vue-router';
import { useRouterStore } from '~/stores/router/router-store';
import {
  cleanSearchParamObject,
  isManagedSearchParam,
  parseSearchParam,
  type SearchParamObject,
  stringifySearchParam,
} from './search-param-object';

interface SyncSearchParamOptions {
  debounceMs?: number;
}

/**
 * Keep the central router store synchronized with the URL's `q` parameter.
 *
 * Feature modules only consume/update `routerStore.queryParams`; they do not
 * need to know how the URL is parsed, serialized, debounced, or navigated.
 */
export function useSyncSearchParamObjectToStore(options: SyncSearchParamOptions = {}) {
  const route = useRoute();
  const vueRouter = useRouter();
  const routerStore = useRouterStore();
  const { queryParams } = storeToRefs(routerStore);
  const debounceMs = options.debounceMs ?? 500;
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;

  const initialValue = typeof route.query.q === 'string' ? route.query.q : null;
  if (isManagedSearchParam(initialValue)) {
    routerStore.setQueryParams(initialValue ? parseSearchParam(initialValue) : {});
  }

  // Initial hydration is required during SSR; browser navigation and address
  // bar writes are registered only in the client-side router lifecycle.
  if (import.meta.client) {
    watch(
      () => route.query.q,
      (rawValue) => {
        const value = typeof rawValue === 'string' ? rawValue : null;
        if (!isManagedSearchParam(value)) return;
        const parsed = value ? parseSearchParam(value) : {};
        if (!isEqual(cleanSearchParamObject(parsed), cleanSearchParamObject(queryParams.value))) {
          routerStore.setQueryParams(parsed);
        }
      },
    );

    watch(
      queryParams,
      (params) => {
        if (debounceTimer) clearTimeout(debounceTimer);
        const queryString = stringifySearchParam(params);
        debounceTimer = setTimeout(() => {
          const rawCurrentValue = typeof route.query.q === 'string' ? route.query.q : null;
          if (!isManagedSearchParam(rawCurrentValue)) return;
          const currentValue = rawCurrentValue ? decodeURIComponent(rawCurrentValue) : '';
          if (queryString === currentValue) return;

          const query: LocationQueryRaw = { ...route.query, q: queryString || undefined };
          void vueRouter.replace({ query });
        }, debounceMs);
      },
      { deep: true, immediate: true },
    );

    onScopeDispose(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
    });
  }

  return {
    queryParams,
    setQueryParams: routerStore.setQueryParams,
    mergeQueryParams: routerStore.mergeQueryParams,
    resetQueryParams: routerStore.resetQueryParams,
  };
}

/** Read and parse `q` reactively without synchronizing it to the router store. */
export function useSearchParamObject() {
  const route = useRoute();
  return computed<SearchParamObject>(() => {
    const value = typeof route.query.q === 'string' ? route.query.q : '';
    return value ? parseSearchParam(value) : {};
  });
}
