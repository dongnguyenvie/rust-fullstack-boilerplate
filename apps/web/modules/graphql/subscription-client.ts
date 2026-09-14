import { createClient, type Client } from 'graphql-ws';
import { deviceHeaders } from '~/modules/session/device';
import { getAccessToken } from '~/modules/session/session';

/**
 * The graphql-ws client for subscriptions (chat, live badges). Browser only,
 * and only while signed in: the graphql plugin starts it on sign-in, restarts
 * it after each token refresh and stops it on sign-out.
 */

let client: Client | null = null;
let socket: WebSocket | null = null;

export function startSubscriptions(wsUrl: string) {
  if (client) return;
  client = createClient({
    url: wsUrl,
    lazy: true,
    // Evaluated on every (re)connect, so a restart picks up the refreshed token.
    // The API merges `headers` into the request it authenticates.
    connectionParams: async () => {
      const token = await getAccessToken();
      return { headers: { ...deviceHeaders(), ...(token ? { Authorization: `Bearer ${token}` } : {}) } };
    },
    retryAttempts: Number.POSITIVE_INFINITY,
    shouldRetry: () => true,
    on: {
      connected: (connected) => {
        socket = connected as WebSocket;
      },
      closed: () => {
        socket = null;
      },
    },
  });
}

/**
 * Reconnects with the current token; graphql-ws resubscribes every active
 * subscription. 4205 is the "client restart" close from the graphql-ws recipe.
 */
export function restartSubscriptions() {
  if (socket?.readyState === WebSocket.OPEN) socket.close(4205, 'Client Restart');
}

export function stopSubscriptions() {
  client?.dispose();
  client = null;
  socket = null;
}

export function getSubscriptionClient(): Client | null {
  return client;
}
