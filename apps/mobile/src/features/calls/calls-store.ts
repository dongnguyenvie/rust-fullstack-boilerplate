import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { patchConversation } from '@/features/chat';
import type { CallFieldsFragment, CallJoinFieldsFragment, CallStatus, VideoCallSettingsFieldsFragment } from '@/graphql/graphql';
import { routes } from '@/lib/routes';

export type Call = CallFieldsFragment;
export type CallJoin = CallJoinFieldsFragment;
export type VideoCalls = VideoCallSettingsFieldsFragment;

/** CHA-108: `ENDED`, `DECLINED`, `CANCELLED` and `MISSED` are final. */
export const FINAL_STATUSES = new Set<CallStatus>(['ENDED', 'DECLINED', 'CANCELLED', 'MISSED']);

type State = {
  calls: Record<string, Call>;
  /** Joins this device got from `startCall`, `answerCall` or `joinCall`; a call without one is on another device. */
  joins: Record<string, CallJoin>;
  /** CHA-102: switch changes heard since the conversation was fetched. */
  videoCalls: Record<string, VideoCalls>;
};

let state: State = { calls: {}, joins: {}, videoCalls: {} };
const listeners = new Set<() => void>();
/** The call on screen, so an event or a resync never opens it twice. */
let screenCallId: string | null = null;
/** Calls this device left (CHA-120): a late resync must not open them again. */
const left = new Set<string>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** RINGING, then ONGOING, then a final state: an older event never moves a call back. */
function rank(status: CallStatus) {
  return FINAL_STATUSES.has(status) ? 2 : status === 'ONGOING' ? 1 : 0;
}

export function putCall(call: Call, join?: CallJoin | null) {
  const current = state.calls[call.id];
  const keep = current && rank(current.status) > rank(call.status);
  set({
    calls: keep ? state.calls : { ...state.calls, [call.id]: call },
    joins: join ? { ...state.joins, [call.id]: join } : state.joins,
  });
}

/** CHA-101, CHA-102: the switches from `callEvents` or my own `setVideoCalls`; also patches the list row. */
export function putVideoCalls(conversationId: string, videoCalls: VideoCalls) {
  set({ videoCalls: { ...state.videoCalls, [conversationId]: videoCalls } });
  patchConversation(conversationId, { videoCalls });
}

export function useCall(callId: string) {
  const snapshot = useSyncExternalStore(subscribe, () => state);
  return { call: snapshot.calls[callId] ?? null, join: snapshot.joins[callId] ?? null };
}

/** The conversation's switches: the latest change heard here, else what the conversation was fetched with. */
export function useVideoCalls(conversationId: string, fetched: VideoCalls | null | undefined): VideoCalls {
  const snapshot = useSyncExternalStore(subscribe, () => state);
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
