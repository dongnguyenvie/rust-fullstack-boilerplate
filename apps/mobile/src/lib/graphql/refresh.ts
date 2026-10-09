import type { ResultOf, VariablesOf } from '@graphql-typed-document-node/core';
import { print } from 'graphql';
import { getClientHeaders, getClientInfo, sessionStore } from '@/features/session';
import { RefreshSessionMutation } from '@/features/session/session.graphql';
import { findGlobalError, reportGlobalError } from './api-errors';
import { API_URL } from '@/lib/config';

// Plain fetch, not urql: it runs inside the auth exchange (spec ACC-40). The document is typed
// (codegen), so a schema rename breaks the typecheck instead of silently signing everyone out.
const REFRESH_SESSION = print(RefreshSessionMutation);

type RefreshResponse = {
  data?: ResultOf<typeof RefreshSessionMutation> | null;
  errors?: { extensions?: Record<string, unknown> | null }[];
};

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

  const variables: VariablesOf<typeof RefreshSessionMutation> = { input: { refreshToken, deviceId: getClientInfo().deviceId } };
  let body: RefreshResponse;
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...getClientHeaders() },
      body: JSON.stringify({ query: REFRESH_SESSION, variables }),
    });
    body = await res.json();
  } catch {
    // Offline or server down: keep the session and let the operation fail; the next call retries.
    return false;
  }

  const tokens = body.data?.refreshSession.session;
  // Maintenance or a too-old build (APP-26) says nothing about the session: keep it, show the gate.
  const global = findGlobalError(body.errors);
  if (!tokens && global && global.code !== 'CONSENT_REQUIRED') {
    reportGlobalError(global);
    return false;
  }
  if (!tokens) {
    await sessionStore.clear();
    return false;
  }
  await sessionStore.setTokens(tokens);
  return true;
}
