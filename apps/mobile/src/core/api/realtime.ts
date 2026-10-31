import { REALTIME_PROTOCOL } from '@/core/brand';
import { WS_URL } from '@/core/config';
import { sessionStore } from '@/core/session';
import { createEmitter } from '@/core/store';
import type {
  ChatCallChangedEvent,
  ChatConversationReadEvent,
  ChatMessageAddedEvent,
  ChatMessageUnsentEvent,
  ChatTypingChangedEvent,
  MatchCreatedEvent,
  MatchRemovedEvent,
} from './__generated__/models';
import { refreshSession } from './refresh';

/** Every frame of `GET /v1/realtime` (the oneOf documented on that operation): `{ type, data }`. */
export type RealtimeEvent =
  | ChatCallChangedEvent
  | ChatConversationReadEvent
  | ChatMessageAddedEvent
  | ChatMessageUnsentEvent
  | ChatTypingChangedEvent
  | MatchCreatedEvent
  | MatchRemovedEvent;

export type RealtimeEventType = RealtimeEvent['type'];
type EventOf<T extends RealtimeEventType> = Extract<RealtimeEvent, { type: T }>;

const BACKOFF_MS = [1_000, 2_000, 4_000, 8_000, 15_000, 30_000];
/** Close code that asks the server side to drop us; we use it to swap in a refreshed token. */
const TOKEN_REFRESHED = 4205;

const events = createEmitter<[event: RealtimeEvent]>();
const reconnected = createEmitter();

let socket: WebSocket | null = null;
let listeners = 0;
let attempt = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let connectedOnce = false;
let lastToken: string | null = null;

function isEvent(value: unknown): value is RealtimeEvent {
  return !!value && typeof value === 'object' && typeof (value as { type?: unknown }).type === 'string';
}

async function open() {
  timer = null;
  if (listeners === 0 || sessionStore.get().status !== 'signedIn' || socket) return;
  if (sessionStore.needsRefresh()) await refreshSession();
  const { accessToken } = sessionStore.get();
  if (!accessToken || socket || listeners === 0) return schedule();
  const ws = new WebSocket(WS_URL, [REALTIME_PROTOCOL, `bearer.${accessToken}`]);
  socket = ws;
  ws.onopen = () => {
    attempt = 0;
    // CHA-15: events may have been missed while the socket was down; listeners refetch.
    if (connectedOnce) reconnected.emit();
    connectedOnce = true;
  };
  ws.onmessage = (message) => {
    try {
      const frame: unknown = JSON.parse(String(message.data));
      if (isEvent(frame)) events.emit(frame);
    } catch {
      // A frame that is not JSON carries nothing the app could use.
    }
  };
  ws.onclose = () => {
    if (socket === ws) socket = null;
    schedule();
  };
  ws.onerror = () => {
    // The close event that follows reconnects.
  };
}

function schedule() {
  if (timer || socket || listeners === 0 || sessionStore.get().status !== 'signedIn') return;
  const delay = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)]!;
  attempt += 1;
  timer = setTimeout(() => void open(), delay);
}

function close() {
  if (timer) clearTimeout(timer);
  timer = null;
  const ws = socket;
  socket = null;
  ws?.close();
}

/**
 * Listens to the realtime socket for one event type; the socket opens with the first listener while
 * signed in and reconnects with backoff. Returns the unsubscribe function.
 */
export function onRealtime<T extends RealtimeEventType>(type: T, handler: (event: EventOf<T>) => void) {
  const off = events.on((event) => {
    if (event.type === type) handler(event as EventOf<T>);
  });
  listeners += 1;
  void open();
  return () => {
    off();
    listeners -= 1;
    if (listeners === 0) close();
  };
}

/** Called after every reconnect of the socket (not the first connect). */
export const onRealtimeReconnect = reconnected.on;

// Sign out closes the socket; a refreshed token reconnects so the server sees the new one.
sessionStore.subscribe(() => {
  const { status, accessToken } = sessionStore.get();
  if (status !== 'signedIn') {
    close();
    attempt = 0;
    connectedOnce = false;
  } else if (lastToken && accessToken && accessToken !== lastToken && socket?.readyState === WebSocket.OPEN) {
    socket.close(TOKEN_REFRESHED, 'Token refreshed');
  } else if (listeners > 0) {
    void open();
  }
  lastToken = accessToken;
});
