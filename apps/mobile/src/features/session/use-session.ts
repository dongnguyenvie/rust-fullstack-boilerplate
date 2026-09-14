import { useCallback, useSyncExternalStore } from 'react';
import { sessionStore, type SessionTokens } from './session-store';

/** Session status for auth routing, plus sign-in / sign-out. */
export function useSession() {
  const { status } = useSyncExternalStore(sessionStore.subscribe, sessionStore.getState);
  const signIn = useCallback((payload: SessionTokens) => sessionStore.setTokens(payload), []);
  // TODO(M1 auth): call the API `signOut` mutation (ACC-37) before clearing local state.
  const signOut = useCallback(() => sessionStore.clear(), []);
  return { status, signIn, signOut };
}
