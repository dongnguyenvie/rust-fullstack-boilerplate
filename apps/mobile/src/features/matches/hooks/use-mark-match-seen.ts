import { useCallback } from 'react';
import { useClient } from 'urql';
import { markMatchSeen } from '../matches-store';

/** MAT-12: the "new" dot goes out at once; the server call is fire-and-forget. */
export function useMarkMatchSeen() {
  const client = useClient();
  return useCallback((matchId: string) => markMatchSeen(client, matchId), [client]);
}
