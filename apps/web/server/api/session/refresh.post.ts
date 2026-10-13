import { defineEventHandler, getHeader } from 'h3';
import { SessionRefreshDocument } from '~/graphql';
import { fetchStatus, HttpErrorCode } from '~/modules/graphql/graphql-errors';
import {
  callApi,
  clearRefreshCookie,
  issueSession,
  readRefreshToken,
  routeError,
} from '~/modules/session/server/session-api';

/**
 * POST /api/session/refresh — rotates the refresh token in the cookie and
 * returns a new access token. Called on page load to restore the session and
 * whenever the access token is about to expire or was rejected. 401 means the
 * member has to sign in again; the cookie is gone by then.
 */
export default defineEventHandler(async (event) => {
  const refreshToken = readRefreshToken(event);
  // The session is bound to the browser's device id (ACC-33); without one the API cannot match it.
  const deviceId = getHeader(event, 'x-device-id');
  if (!refreshToken || !deviceId) {
    throw routeError(401, HttpErrorCode.UNAUTHENTICATED);
  }

  try {
    const result = await callApi(
      event,
      useRuntimeConfig(event),
      SessionRefreshDocument,
      { input: { refreshToken, deviceId } },
    );
    return issueSession(event, result.refreshSession.session);
  } catch (error) {
    // Expired, revoked or already rotated (ACC-32): the cookie is dead either way.
    if (fetchStatus(error) === 401) clearRefreshCookie(event);
    throw error;
  }
});
