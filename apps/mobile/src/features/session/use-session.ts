import { useCallback, useSyncExternalStore } from 'react';
import { useClient, type Client } from 'urql';
import { SignOutMutation } from './session.graphql';
import { sessionStore, type SessionPayload } from './session-store';
import { reportError } from '@/lib/observability';

type SignOutHook = (client: Client) => Promise<void>;
const signOutHooks = new Set<SignOutHook>();

/** Work that still needs the session before sign-out revokes it (the push token, NTF-9). */
export function onBeforeSignOut(hook: SignOutHook) {
  signOutHooks.add(hook);
  return () => {
    signOutHooks.delete(hook);
  };
}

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
    await Promise.all([...signOutHooks].map((hook) => hook(client).catch((e) => reportError(e, 'session.signOutHook'))));
    await client.mutation(SignOutMutation, {}).toPromise().catch((e) => reportError(e, 'session.signOut'));
    await sessionStore.clear();
  }, [client]);
  return { status, member, needsConsent, signIn, signOut };
}
