import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { print } from 'graphql';
import { createError, deleteCookie, getCookie, getHeader, getRequestIP, setCookie, type H3Event } from 'h3';
import type { SessionAuthPayloadFragment } from '~/graphql';
import { resolveApiUrls } from '~/modules/graphql/api-url';
import { errorCode, HttpErrorCode, WebErrorCode, type GraphQLErrorLike, type RouteErrorData } from '~/modules/graphql/graphql-errors';
import type { ClientSession } from '../session-types';

/**
 * Server-side half of the member session, used by server/api/session/*.
 * These routes are the only code that sees a refresh token: they call the API
 * auth mutations, keep the refresh token in an httpOnly cookie and hand the
 * browser just the access token.
 */

const REFRESH_COOKIE = 'hf_refresh';
/** ACC-31: refresh tokens slide to 30 days on each refresh. */
const REFRESH_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

/** `AuthPayload` (ACC-90), as far as the session routes read it. */
export type ApiAuthPayload = SessionAuthPayloadFragment;

interface ApiConfig {
  public: { apiEndpoint?: unknown; useSsl?: unknown };
}

interface GraphQLResponse<T> {
  data?: T | null;
  errors?: GraphQLErrorLike[];
}

/** Headers the API needs to attribute the call to this browser (ACC-26, ACC-33). */
function forwardedHeaders(event: H3Event): Record<string, string> {
  const headers: Record<string, string> = { 'content-type': 'application/json', 'x-platform': 'web' };
  const deviceId = getHeader(event, 'x-device-id');
  const userAgent = getHeader(event, 'user-agent');
  const authorization = getHeader(event, 'authorization');
  const ip = getRequestIP(event, { xForwardedFor: true });
  if (deviceId) headers['x-device-id'] = deviceId;
  if (userAgent) headers['user-agent'] = userAgent;
  if (authorization) headers.authorization = authorization;
  if (ip) headers['x-forwarded-for'] = ip;
  return headers;
}

/**
 * Calls one API operation (a codegen document, so a schema drift fails the typecheck) on behalf of the browser. A GraphQL error becomes an
 * h3 error with the API's status (401 for `UNAUTHENTICATED` / `SESSION_REVOKED`,
 * so the browser treats it as "signed out") and its domain code and extras in
 * `data`; an unreachable API is 502.
 */
export async function callApi<T, V extends Record<string, unknown> = Record<string, never>>(
  event: H3Event,
  config: ApiConfig,
  document: TypedDocumentNode<T, V>,
  variables?: V,
): Promise<T> {
  const { graphqlUrl } = resolveApiUrls(config.public.apiEndpoint, config.public.useSsl);
  let response: GraphQLResponse<T>;
  try {
    response = await $fetch<GraphQLResponse<T>>(graphqlUrl, {
      method: 'POST',
      headers: forwardedHeaders(event),
      body: { query: print(document), variables: variables ?? {} },
      // The API answers GraphQL errors with 200 or 4xx bodies alike; read both.
      ignoreResponseError: true,
    });
  } catch {
    throw routeError(502, WebErrorCode.NETWORK);
  }

  const error = response.errors?.[0];
  if (error || !response.data) {
    const code = errorCode(error) ?? HttpErrorCode.INTERNAL_SERVER_ERROR;
    const { code: _code, statusCode: _statusCode, message: _message, error: _error, ...extras } =
      error?.extensions?.originalError ?? {};
    const status = error?.extensions?.status;
    const statusCode = typeof status === 'number' && status >= 400 && status < 500 ? status : 400;
    throw routeError(statusCode, code, extras);
  }
  return response.data;
}

/**
 * ENG-305: the one way a server route fails. The code is both the `statusMessage` and
 * `data.code`, the extras ride in `data.extensions`; the browser reads it with `fetchFailure`.
 */
export function routeError(statusCode: number, code: string, extensions: Record<string, unknown> = {}) {
  const data: RouteErrorData = { code, extensions };
  return createError({ statusCode, statusMessage: code, data });
}

/** Stores the refresh token and returns what the browser may hold. */
export function issueSession(event: H3Event, payload: ApiAuthPayload): ClientSession {
  setCookie(event, REFRESH_COOKIE, payload.refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: !import.meta.dev,
    // Only the session routes ever need it.
    path: '/api/session',
    maxAge: REFRESH_COOKIE_MAX_AGE,
  });
  return {
    accessToken: payload.accessToken,
    expiresAt: new Date(payload.accessTokenExpiresAt).getTime(),
    userId: payload.user.id,
    memberStatus: payload.user.status,
    isNewUser: payload.isNewUser,
    needsConsent: payload.needsConsent,
  };
}

export function readRefreshToken(event: H3Event): string | undefined {
  return getCookie(event, REFRESH_COOKIE);
}

export function clearRefreshCookie(event: H3Event) {
  deleteCookie(event, REFRESH_COOKIE, { path: '/api/session' });
}
