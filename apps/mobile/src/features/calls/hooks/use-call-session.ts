import { useMemo } from 'react';
import { useClient } from 'urql';
import {
  ActiveCallDocument,
  AnswerCallDocument,
  DeclineCallDocument,
  EndCallDocument,
  KeepCallAliveDocument,
} from '@/graphql';
import { putCall } from '../calls-store';

/**
 * The call screen's server side (CHA-110..120): every result lands in the calls store, which drives the screen.
 * The calls are fire-and-continue: a failed end or decline leaves the call to the server's own timeouts (CHA-113).
 */
export function useCallSession(callId: string) {
  const client = useClient();
  return useMemo(
    () => ({
      async end() {
        const { data } = await client.mutation(EndCallDocument, { input: { callId } }).toPromise();
        if (data) putCall(data.endCall.call);
      },
      /** Opened from a push or a link: the call may not be known here yet (CHA-118). */
      async loadActive() {
        const { data } = await client
          .query(ActiveCallDocument, {}, { requestPolicy: 'network-only' })
          .toPromise();
        if (data?.activeCall.call?.id === callId) putCall(data.activeCall.call);
      },
      /** CHA-113: `false` when the call is already final. */
      async keepAlive(): Promise<boolean> {
        const { data } = await client.mutation(KeepCallAliveDocument, { input: { callId } }).toPromise();
        return data?.keepCallAlive.ok !== false;
      },
      /** True once this device has the join. */
      async answer(): Promise<boolean> {
        const { data } = await client.mutation(AnswerCallDocument, { input: { callId } }).toPromise();
        if (!data) return false;
        putCall(data.answerCall.call, data.answerCall.call.join);
        return true;
      },
      async decline() {
        const { data } = await client.mutation(DeclineCallDocument, { input: { callId } }).toPromise();
        if (data) putCall(data.declineCall.call);
      },
    }),
    [client, callId],
  );
}
