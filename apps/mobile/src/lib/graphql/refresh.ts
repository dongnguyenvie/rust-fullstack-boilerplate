import { getClientHeaders, sessionStore, type SessionTokens } from '@/features/session';
import { API_URL } from './config';

// Hand-written, not codegen: the API does not expose `refreshSession` yet (spec ACC-40).
// The M1 API auth ticket adds it; if it renames it, update this document.
const REFRESH_SESSION = `
  mutation RefreshSession($input: RefreshSessionInput!) {
    refreshSession(input: $input) {
      accessToken
      refreshToken
    }
  }
`;

type RefreshResponse = { data?: { refreshSession?: SessionTokens | null } | null; errors?: unknown[] };

let inFlight: Promise<boolean> | null = null;

/**
 * Rotates the token pair. Single-flight: concurrent callers share one request, because a
 * rotated refresh token presented twice revokes the session (ACC-32).
 * Resolves true when a fresh access token is in the store.
 */
export function refreshSession(): Promise<boolean> {
  inFlight ??= run().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function run(): Promise<boolean> {
  const refreshToken = await sessionStore.getRefreshToken();
  if (!refreshToken) {
    await sessionStore.clear();
    return false;
  }

  let body: RefreshResponse;
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...getClientHeaders() },
      body: JSON.stringify({ query: REFRESH_SESSION, variables: { input: { refreshToken } } }),
    });
    body = await res.json();
  } catch {
    // Offline or server down: keep the session and let the operation fail; the next call retries.
    return false;
  }

  const tokens = body.data?.refreshSession;
  if (!tokens) {
    await sessionStore.clear();
    return false;
  }
  await sessionStore.setTokens(tokens);
  return true;
}
