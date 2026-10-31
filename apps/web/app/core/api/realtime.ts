import { getCurrentInstance, onScopeDispose } from 'vue';
import type {
  ChatCallChangedEvent,
  ChatConversationReadEvent,
  ChatMessageAddedEvent,
  ChatMessageUnsentEvent,
  ChatTypingChangedEvent,
  MatchCreatedEvent,
  MatchRemovedEvent,
} from './__generated__/member/models';
import { getAccessToken } from '~/core/session/session';

/**
 * The realtime client (replaces graphql-ws): one WebSocket to `GET /v1/realtime`, authenticated
 * with the `Sec-WebSocket-Protocol` pair `heartflint.realtime.v1` + `bearer.<token>`, frames are
 * `{ type, data }` envelopes typed from the generated models. Reconnects with backoff; the token is
 * read again on each connect. Feature hooks subscribe by event `type` with `useRealtimeEvent`
 * and update the query cache or their own state.
 */

export type RealtimeEvent =
  | ChatCallChangedEvent
  | ChatConversationReadEvent
  | ChatMessageAddedEvent
  | ChatMessageUnsentEvent
  | ChatTypingChangedEvent
  | MatchCreatedEvent
  | MatchRemovedEvent;
export type RealtimeEventType = RealtimeEvent['type'];
export type RealtimeEventOf<T extends RealtimeEventType> = Extract<RealtimeEvent, { type: T }>;

const PROTOCOL = 'heartflint.realtime.v1';
const BACKOFF_MS = [500, 1000, 2000, 5000, 10_000, 30_000];

type Listener = (event: RealtimeEvent) => void;

let wsUrl = '';
let socket: WebSocket | null = null;
let running = false;
let attempt = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<Listener>();
const reconnectListeners = new Set<() => void>();

async function connect() {
  if (!running || socket) return;
  const token = await getAccessToken();
  if (!running || socket || !token) return;
  const ws = new WebSocket(wsUrl, [PROTOCOL, `bearer.${token}`]);
  socket = ws;
  ws.onopen = () => {
    const recovered = attempt > 0;
    attempt = 0;
    // Events missed while offline are not replayed: listeners refetch what they show.
    if (recovered) reconnectListeners.forEach((listener) => listener());
  };
  ws.onmessage = (message) => {
    try {
      const event = JSON.parse(String(message.data)) as RealtimeEvent;
      if (event && typeof event.type === 'string') listeners.forEach((listener) => listener(event));
    } catch {
      // A frame that is not a JSON envelope (ping text, junk) is ignored.
    }
  };
  ws.onclose = () => {
    if (socket === ws) socket = null;
    if (!running) return;
    const delay = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)]!;
    attempt += 1;
    retryTimer = setTimeout(() => void connect(), delay);
  };
}

/** Starts the connection while signed in (the api plugin calls this). */
export function startRealtime(url: string) {
  wsUrl = url;
  running = true;
  void connect();
}

/** Reconnects with the current token after a refresh. */
export function restartRealtime() {
  if (!running) return;
  socket?.close(1000, 'token refreshed');
}

export function stopRealtime() {
  running = false;
  attempt = 0;
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  socket?.close(1000, 'signed out');
  socket = null;
}

/**
 * Calls `handler` for every event of `type` until the calling scope (component / effect scope)
 * is disposed. `onReconnect` runs after a dropped connection came back: refetch there.
 */
export function useRealtimeEvent<T extends RealtimeEventType>(
  type: T,
  handler: (event: RealtimeEventOf<T>) => void,
  onReconnect?: () => void,
) {
  const listener: Listener = (event) => {
    if (event.type === type) handler(event as RealtimeEventOf<T>);
  };
  listeners.add(listener);
  if (onReconnect) reconnectListeners.add(onReconnect);
  const dispose = () => {
    listeners.delete(listener);
    if (onReconnect) reconnectListeners.delete(onReconnect);
  };
  if (getCurrentInstance()) onScopeDispose(dispose);
  return dispose;
}
