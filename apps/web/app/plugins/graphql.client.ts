import { ROUTES } from '~/core/navigation/routes';
import { useApiConfig } from '~/core/graphql/composables/use-api-config';
import { createGraphQLClient } from '~/core/graphql/graphql-client';
import {
  restartSubscriptions,
  startSubscriptions,
  stopSubscriptions,
} from '~/core/graphql/subscription-client';
import { restoreSession, setSessionExpiredHandler } from '~/core/session/session';
import { useSessionStore } from '~/core/session/session-store';
import { watch } from 'vue';
import { defineNuxtPlugin, useRouter } from '#imports';

/**
 * Client-only: installs the villus client, restores the member session from
 * the refresh cookie and keeps the graphql-ws client in step with it.
 *
 * Not parallel, and the restore is awaited, so route middleware never runs
 * while the session is still `loading`.
 */
export default defineNuxtPlugin({
  name: 'graphql',
  parallel: false,
  async setup(nuxtApp) {
    const { graphqlUrl, wsUrl } = useApiConfig();
    nuxtApp.vueApp.use(createGraphQLClient(graphqlUrl));

    const router = useRouter();
    setSessionExpiredHandler(() => {
      const redirect = router.currentRoute.value.fullPath;
      void router.push({ path: ROUTES.auth.signIn, query: { redirect } });
    });

    const session = useSessionStore();
    watch(
      () => [session.status, session.accessToken] as const,
      ([status], [previousStatus]) => {
        if (status !== 'signedIn') return stopSubscriptions();
        if (previousStatus !== 'signedIn') return startSubscriptions(wsUrl);
        restartSubscriptions();
      },
    );

    await restoreSession();
  },
});
