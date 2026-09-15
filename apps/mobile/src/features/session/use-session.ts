import { useCallback, useSyncExternalStore } from 'react';
import { useClient } from 'urql';
import { SignOutMutation } from './session.graphql';
import { sessionStore, type SessionPayload } from './session-store';

/** Session state without the API client; for code outside the urql provider. */
export function useSessionState() {
  return useSyncExternalStore(sessionStore.subscribe, sessionStore.getState);
}

/** Session status and member snapshot for auth routing, plus sign-in / sign-out. */
export function useSession() {
  const { status, member, needsConsent } = useSessionState();
  const client = useClient();
  const signIn = useCallback((payload: SessionPayload) => sessionStore.setTokens(payload), []);
  // ACC-37: revoke the session on the API first; local state is cleared even when that fails (offline).
  const signOut = useCallback(async () => {
    await client.mutation(SignOutMutation, {}).toPromise().catch(() => undefined);
    await sessionStore.clear();
  }, [client]);
  return { status, member, needsConsent, signIn, signOut };
}
