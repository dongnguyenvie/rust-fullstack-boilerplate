import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useClient, type Client } from 'urql';
import { CallStatus, CallEventType } from '@repo/core';
import { onWsReconnect, useSubscriptionEvent } from '@/core/graphql';
import { ActiveCallDocument, CallChangedDocument } from '@/graphql';
import { openCallScreen, putCall, putVideoCalls } from './calls-store';
import { reportError } from '@/core/observability';

/** CHA-118: a call still ringing for me opens the incoming call screen. */
async function syncActiveCall(client: Client) {
  const { data } = await client.query(ActiveCallDocument, {}, { requestPolicy: 'network-only' }).toPromise();
  const call = data?.activeCall.call;
  if (!call) return;
  putCall(call);
  if (call.status === CallStatus.RINGING && !call.outgoing) openCallScreen(call.id);
}

/**
 * Realtime for video calls while signed in (CHA-118): one `callChanged` feeds the call
 * screen and the switches (CHA-102); `RINGING` for me as callee opens the incoming call
 * screen. App start, a socket reconnect and the foreground read `activeCall`, so a ring
 * missed meanwhile still shows. Mounted once under the tabs, next to `ChatEvents`; renders nothing.
 */
export function CallEvents() {
  const client = useClient();

  useSubscriptionEvent({ query: CallChangedDocument }, (data) => {
    const event = data.callChanged;
    if (event.videoCalls) putVideoCalls(event.conversationId, event.videoCalls);
    if (event.call) {
      putCall(event.call);
      if (
        event.type === CallEventType.RINGING &&
        !event.call.outgoing &&
        event.call.status === CallStatus.RINGING
      )
        openCallScreen(event.call.id);
    }
  });

  useEffect(() => {
    const sync = () => void syncActiveCall(client).catch((e) => reportError(e, 'calls.sync'));
    sync();
    const off = onWsReconnect(sync);
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') sync();
    });
    return () => {
      off();
      sub.remove();
    };
  }, [client]);

  return null;
}
