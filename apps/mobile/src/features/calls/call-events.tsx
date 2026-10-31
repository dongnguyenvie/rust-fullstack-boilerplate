import { useEffect } from 'react';
import { AppState } from 'react-native';
import { CallStatus, CallEventType } from '@repo/core';
import { attempt, onRealtimeReconnect, useRealtimeEvent } from '@/core/api';
import { activeCall } from '@/core/api/__generated__/chats/chats';
import { openCallScreen, putCall, putVideoCalls } from './calls-store';
import { reportError } from '@/core/observability';

/** CHA-118: a call still ringing for me opens the incoming call screen. */
async function syncActiveCall() {
  const result = await attempt(() => activeCall());
  const call = result.ok ? result.value.call : null;
  if (!call) return;
  putCall(call);
  if (call.status === CallStatus.RINGING && !call.outgoing) openCallScreen(call.id);
}

/**
 * Realtime for video calls while signed in (CHA-118): the `callChanged` event feeds the call
 * screen and the switches (CHA-102); `RINGING` for me as callee opens the incoming call
 * screen. App start, a socket reconnect and the foreground read `activeCall`, so a ring
 * missed meanwhile still shows. Mounted once under the tabs, next to `ChatEvents`; renders nothing.
 */
export function CallEvents() {
  useRealtimeEvent('callChanged', ({ data }) => {
    if (data.videoCalls) putVideoCalls(data.conversationId, data.videoCalls);
    if (data.call) {
      putCall(data.call);
      if (
        data.type === CallEventType.RINGING &&
        !data.call.outgoing &&
        data.call.status === CallStatus.RINGING
      )
        openCallScreen(data.call.id);
    }
  });

  useEffect(() => {
    const sync = () => void syncActiveCall().catch((e) => reportError(e, 'calls.sync'));
    sync();
    const off = onRealtimeReconnect(sync);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') sync();
    });
    return () => {
      off();
      sub.remove();
    };
  }, []);

  return null;
}
