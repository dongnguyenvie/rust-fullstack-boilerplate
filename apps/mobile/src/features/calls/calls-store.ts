import { router } from 'expo-router';
import { CallStatus } from '@repo/core';
import { routes } from '@/core/navigation/routes';
import type { ChatCallStatus } from '@/core/api';
import { createEmitter, createStore } from '@/core/store';
import type { Call, CallJoin, VideoCalls } from './types';

/** CHA-108: `ENDED`, `DECLINED`, `CANCELLED` and `MISSED` are final. */
export const FINAL_STATUSES = new Set<ChatCallStatus>([
  CallStatus.ENDED,
  CallStatus.DECLINED,
  CallStatus.CANCELLED,
  CallStatus.MISSED,
]);

type State = {
  calls: Record<string, Call>;
  /** Joins this device got from `startCall`, `answerCall` or `joinCall`; a call without one is on another device. */
  joins: Record<string, CallJoin>;
  /** CHA-102: switch changes heard since the conversation was fetched. */
  videoCalls: Record<string, VideoCalls>;
};

const store = createStore<State>({ calls: {}, joins: {}, videoCalls: {} });
/** The call on screen, so an event or a resync never opens it twice. */
let screenCallId: string | null = null;
/** Calls this device left (CHA-120): a late resync must not open them again. */
const left = new Set<string>();

/** RINGING, then ONGOING, then a final state: an older event never moves a call back. */
function rank(status: ChatCallStatus) {
  return FINAL_STATUSES.has(status) ? 2 : status === CallStatus.ONGOING ? 1 : 0;
}

export function putCall(call: Call, join?: CallJoin | null) {
  const current = store.get().calls[call.id];
  const keep = current && rank(current.status) > rank(call.status);
  store.set({
    calls: keep ? store.get().calls : { ...store.get().calls, [call.id]: call },
    joins: join ? { ...store.get().joins, [call.id]: join } : store.get().joins,
  });
}

const videoCallsChanged = createEmitter<[conversationId: string, videoCalls: VideoCalls]>();

/** The conversation list patches its row from here, so calls imports no chat code (ENG-498). */
export const onVideoCallsChanged = videoCallsChanged.on;

/** CHA-101, CHA-102: the switches from `callEvents` or my own `setVideoCalls`; also patches the list row. */
export function putVideoCalls(conversationId: string, videoCalls: VideoCalls) {
  store.set({ videoCalls: { ...store.get().videoCalls, [conversationId]: videoCalls } });
  videoCallsChanged.emit(conversationId, videoCalls);
}

export function useCall(callId: string) {
  const snapshot = store.use();
  return { call: snapshot.calls[callId] ?? null, join: snapshot.joins[callId] ?? null };
}

/** The conversation's switches: the latest change heard here, else what the conversation was fetched with. */
export function useVideoCalls(conversationId: string, fetched: VideoCalls | null | undefined): VideoCalls {
  const snapshot = store.use();
  return snapshot.videoCalls[conversationId] ?? fetched ?? { mine: false, theirs: false, unlocked: false };
}

export function setScreenCall(callId: string | null) {
  screenCallId = callId;
}

export function markCallLeft(callId: string) {
  left.add(callId);
}

/** CHA-118: the full-screen call screen, unless it is already up or this device left that call. */
export function openCallScreen(callId: string) {
  if (screenCallId === callId || left.has(callId)) return;
  router.push(routes.call(callId));
}
