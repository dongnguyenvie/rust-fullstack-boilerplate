import { authExchange } from '@urql/exchange-auth';
import { cacheExchange, Client, fetchExchange, subscriptionExchange } from 'urql';
import { getClientHeaders, sessionStore } from '@/core/session';
import { globalErrorExchange } from './api-errors';
import { API_URL } from '@/core/config';
import { refreshSession } from './refresh';
import { getWsClient } from './ws';

const auth = authExchange(async (utils) => {
  await sessionStore.bootstrap();
  return {
    addAuthToOperation(operation) {
      const { accessToken } = sessionStore.get();
      const headers = getClientHeaders();
      return utils.appendHeaders(
        operation,
        accessToken ? { ...headers, Authorization: `Bearer ${accessToken}` } : headers,
      );
    },
    willAuthError: () => sessionStore.needsRefresh(),
    didAuthError: (error) => error.graphQLErrors.some((e) => e.extensions?.code === 'UNAUTHENTICATED'),
    async refreshAuth() {
      await refreshSession();
    },
  };
});

const subscriptions = subscriptionExchange({
  forwardSubscription(request) {
    const input = { ...request, query: request.query ?? '' };
    return {
      subscribe(sink) {
        const ws = getWsClient();
        if (!ws) {
          sink.error(new Error('Subscriptions require a signed-in session'));
          return { unsubscribe() {} };
        }
        return { unsubscribe: ws.subscribe(input, sink) };
      },
    };
  },
});

/** A fresh client (and cache); the provider makes a new one on every sign-in / sign-out. */
export function createGraphqlClient() {
  return new Client({
    url: API_URL,
    exchanges: [cacheExchange, globalErrorExchange, auth, fetchExchange, subscriptions],
  });
}
