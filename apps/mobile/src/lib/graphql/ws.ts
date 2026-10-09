import { createClient, type Client } from 'graphql-ws';
import { getClientHeaders, sessionStore } from '@/features/session';
import { WS_URL } from '@/lib/config';
import { refreshSession } from './refresh';

/** Close code graphql-ws treats as retryable; the client reconnects and resubscribes. */
const RESTART_CODE = 4205;

let client: Client | null = null;
let socket: WebSocket | null = null;
let lastToken: string | null = null;
let connectedOnce = false;
const reconnectListeners = new Set<() => void>();

function create(): Client {
  return createClient({
    url: WS_URL,
    lazy: true,
    retryAttempts: Infinity,
    // Evaluated on every (re)connect, so a reconnect always carries the current token.
    connectionParams: async () => {
      if (sessionStore.needsRefresh()) await refreshSession();
      const { accessToken } = sessionStore.getState();
      return {
        headers: { ...getClientHeaders(), ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}) },
      };
    },
    on: {
      // CHA-15: events may have been missed while the socket was down; listeners refetch.
      connected: () => {
        if (connectedOnce) reconnectListeners.forEach((l) => l());
        connectedOnce = true;
      },
      opened: (opened) => {
        socket = opened as WebSocket;
      },
      closed: () => {
        socket = null;
      },
    },
  });
}

/** The WebSocket client, created on first use while signed in; null when signed out. */
export function getWsClient(): Client | null {
  if (sessionStore.getState().status !== 'signedIn') return null;
  client ??= create();
  return client;
}

/** Called after every reconnect of the socket (not the first connect). */
export function onWsReconnect(listener: () => void): () => void {
  reconnectListeners.add(listener);
  return () => void reconnectListeners.delete(listener);
}

// Sign out closes the socket; a refreshed token reconnects so the server sees the new one.
sessionStore.subscribe(() => {
  const { status, accessToken } = sessionStore.getState();
  if (status !== 'signedIn') {
    client?.dispose();
    client = null;
    socket = null;
    connectedOnce = false;
  } else if (lastToken && accessToken && accessToken !== lastToken && socket?.readyState === WebSocket.OPEN) {
    socket.close(RESTART_CODE, 'Token refreshed');
  }
  lastToken = accessToken;
});
