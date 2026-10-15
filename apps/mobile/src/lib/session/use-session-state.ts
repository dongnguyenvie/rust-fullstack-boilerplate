import { sessionStore } from './session-store';

/** Session state without the API client; for code outside the urql provider. */
export function useSessionState() {
  return sessionStore.use();
}
