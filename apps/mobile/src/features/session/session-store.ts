import * as SecureStore from 'expo-secure-store';
import { loadDeviceId } from './device';

const REFRESH_TOKEN_KEY = 'hf.refreshToken';
/** Refresh ahead of time when the access token expires within this window. */
const EXPIRY_MARGIN_MS = 30_000;

export type SessionStatus = 'loading' | 'signedOut' | 'signedIn';

/** What a sign-in or refresh mutation returns. */
export type SessionTokens = { accessToken: string; refreshToken: string };

type State = {
  status: SessionStatus;
  /** In memory only; null while signed in means "refresh before the next call". */
  accessToken: string | null;
  accessTokenExpiresAt: number | null;
};

let state: State = { status: 'loading', accessToken: null, accessTokenExpiresAt: null };
const listeners = new Set<() => void>();
let ready: Promise<void> | null = null;

function setState(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

/** Reads `exp` from the JWT payload; the token is not verified here, the API does that. */
function readExpiry(token: string): number | null {
  try {
    const part = token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '=')));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export const sessionStore = {
  getState: () => state,

  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  /** Loads the device id and any saved refresh token; safe to call many times. */
  bootstrap(): Promise<void> {
    ready ??= (async () => {
      await loadDeviceId();
      const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
      // Signed in without an access token: the first API call refreshes, so start-up works offline.
      setState({ status: refreshToken ? 'signedIn' : 'signedOut' });
    })();
    return ready;
  },

  getRefreshToken: () => SecureStore.getItemAsync(REFRESH_TOKEN_KEY),

  /** True when signed in and the access token is missing or expires within 30 s. */
  needsRefresh() {
    if (state.status !== 'signedIn') return false;
    if (!state.accessToken) return true;
    return state.accessTokenExpiresAt !== null && state.accessTokenExpiresAt - Date.now() < EXPIRY_MARGIN_MS;
  },

  async setTokens(tokens: SessionTokens) {
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken);
    setState({
      status: 'signedIn',
      accessToken: tokens.accessToken,
      accessTokenExpiresAt: readExpiry(tokens.accessToken),
    });
  },

  async clear() {
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    setState({ status: 'signedOut', accessToken: null, accessTokenExpiresAt: null });
  },
};
