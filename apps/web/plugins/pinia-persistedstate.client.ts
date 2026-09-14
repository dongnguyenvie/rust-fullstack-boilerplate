import type { Pinia } from 'pinia';
import { createPersistedState } from 'pinia-plugin-persistedstate';

/** Register pinia-plugin-persistedstate for client-side store persistence */
export default defineNuxtPlugin((nuxtApp) => {
  const pinia = nuxtApp.$pinia as Pinia;
  pinia.use(createPersistedState());
});
