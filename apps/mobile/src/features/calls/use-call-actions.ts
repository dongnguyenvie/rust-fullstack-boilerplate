import { useCallback, useState } from 'react';
import { useClient } from 'urql';
import { readApiError } from '@/lib/graphql';
import { SetVideoCallsDocument, StartCallDocument } from '@/graphql';
import { openCallScreen, putCall, putVideoCalls } from './calls-store';
import type { VideoCalls } from './types';

/** CHA-109: rings the other member and opens the call screen; `onError` gets the API code. */
export function useStartCall(onError: (code: string) => void) {
  const client = useClient();
  const [starting, setStarting] = useState(false);
  const start = useCallback(
    async (conversationId: string) => {
      setStarting(true);
      const { data, error } = await client.mutation(StartCallDocument, { input: { conversationId } }).toPromise();
      setStarting(false);
      if (!data) return onError(readApiError(error).code);
      const { call } = data.startCall;
      putCall(call, call.join);
      openCallScreen(call.id);
    },
    [client, onError],
  );
  return { start, starting };
}

/** CHA-100: my switch, shown at once and put back when the API refuses. */
export function useSetVideoCalls(onError: (code: string) => void) {
  const client = useClient();
  return useCallback(
    async (conversationId: string, current: VideoCalls, enabled: boolean) => {
      putVideoCalls(conversationId, { ...current, mine: enabled, unlocked: enabled && current.theirs });
      const { data, error } = await client.mutation(SetVideoCallsDocument, { input: { conversationId, enabled } }).toPromise();
      if (data) return putVideoCalls(conversationId, data.setVideoCalls.videoCalls);
      putVideoCalls(conversationId, current);
      onError(readApiError(error).code);
    },
    [client, onError],
  );
}
