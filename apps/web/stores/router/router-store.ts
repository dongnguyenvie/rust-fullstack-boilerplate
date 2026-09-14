import { defineStore } from 'pinia';
import type { SearchParamObject } from '~/core/router/search-param-object';

interface RouterState {
  /** Typed state mirrored to the URL's compact `q` query parameter. */
  queryParams: SearchParamObject;
}

export const useRouterStore = defineStore('router', {
  state: (): RouterState => ({
    queryParams: {},
  }),

  actions: {
    setQueryParams(queryParams: SearchParamObject) {
      this.queryParams = queryParams;
    },
    mergeQueryParams(queryParams: SearchParamObject) {
      this.queryParams = { ...this.queryParams, ...queryParams };
    },
    removeQueryParams(...keys: string[]) {
      const queryParams = { ...this.queryParams };
      for (const key of keys) delete queryParams[key];
      this.queryParams = queryParams;
    },
    resetQueryParams() {
      this.queryParams = {};
    },
  },
});
