import { defineEventHandler } from 'h3';
import { AdminRefreshDocument } from '~/graphql';
import { fetchStatus, HttpErrorCode } from '~/core/graphql/graphql-errors';
import {
  clearAdminRefreshCookie,
  issueAdminSession,
  readAdminRefreshToken,
} from '~/features/admin/session/server/admin-session-api';
import { callApi, routeError } from '~/core/session/server/session-api';
import { useRuntimeConfig } from '#imports';

/**
 * POST /api/admin-session/refresh — rotates the admin refresh token and
 * returns a new access token. 401 means the admin has to sign in again (12 h
 * absolute end, revoked, or a rotated token replayed); the cookie is gone by then.
 */
export default defineEventHandler(async (event) => {
  const refreshToken = readAdminRefreshToken(event);
  if (!refreshToken) {
    throw routeError(401, HttpErrorCode.UNAUTHENTICATED);
  }

  try {
    const result = await callApi(event, useRuntimeConfig(event), AdminRefreshDocument, {
      input: { refreshToken },
    });
    return issueAdminSession(event, result.adminRefresh.session);
  } catch (error) {
    if (fetchStatus(error) === 401) clearAdminRefreshCookie(event);
    throw error;
  }
});
