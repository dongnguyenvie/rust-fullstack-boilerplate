import { useCallback, useState } from 'react';
import { useClient } from 'urql';
import { readAuthError } from '@/features/auth';
import { SetVideoCallsMutation, StartCallMutation } from './calls.graphql';
import { openCallScreen, putCall, putVideoCalls, type VideoCalls } from './calls-store';

/** CHA-109: rings the other member and opens the call screen; `onError` gets the API code. */
export function useStartCall(onError: (code: string) => void) {
  const client = useClient();
  const [starting, setStarting] = useState(false);
  const start = useCallback(
    async (conversationId: string) => {
      setStarting(true);
      const { data, error } = await client.mutation(StartCallMutation, { conversationId }).toPromise();
      setStarting(false);
      if (!data) return onError(error ? readAuthError(error).code : 'UNKNOWN');
      putCall(data.startCall, data.startCall.join);
      openCallScreen(data.startCall.id);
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
      const { data, error } = await client.mutation(SetVideoCallsMutation, { conversationId, enabled }).toPromise();
      if (data) return putVideoCalls(conversationId, data.setVideoCalls);
      putVideoCalls(conversationId, current);
      onError(error ? readAuthError(error).code : 'UNKNOWN');
    },
    [client, onError],
  );
}
