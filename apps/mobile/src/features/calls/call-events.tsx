import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useClient, useSubscription, type Client } from 'urql';
import { onWsReconnect } from '@/lib/graphql';
import { ActiveCallQuery, CallEventsSubscription } from './calls.graphql';
import { openCallScreen, putCall, putVideoCalls } from './calls-store';
import { reportError } from '@/lib/observability';

/** CHA-118: a call still ringing for me opens the incoming call screen. */
async function syncActiveCall(client: Client) {
  const { data } = await client.query(ActiveCallQuery, {}, { requestPolicy: 'network-only' }).toPromise();
  const call = data?.activeCall;
  if (!call) return;
  putCall(call);
  if (call.status === 'RINGING' && !call.outgoing) openCallScreen(call.id);
}

/**
 * Realtime for video calls while signed in (CHA-118): one `callEvents` feeds the call
 * screen and the switches (CHA-102); `RINGING` for me as callee opens the incoming call
 * screen. App start, a socket reconnect and the foreground read `activeCall`, so a ring
 * missed meanwhile still shows. Mounted once under the tabs, next to `ChatEvents`; renders nothing.
 */
export function CallEvents() {
  const client = useClient();

  useSubscription({ query: CallEventsSubscription }, (_prev, data) => {
    const event = data.callEvents;
    if (event.videoCalls) putVideoCalls(event.conversationId, event.videoCalls);
    if (event.call) {
      putCall(event.call);
      if (event.type === 'RINGING' && !event.call.outgoing && event.call.status === 'RINGING') openCallScreen(event.call.id);
    }
    return data;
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
