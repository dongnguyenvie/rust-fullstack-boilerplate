import { createError, defineEventHandler } from 'h3';
import {
  ADMIN_AUTH_PAYLOAD_SELECTION,
  clearAdminRefreshCookie,
  issueAdminSession,
  readAdminRefreshToken,
  type ApiAdminAuthPayload,
} from '~/modules/admin/server/admin-session-api';
import { callApi } from '~/modules/session/server/session-api';

/**
 * POST /api/admin-session/refresh — rotates the admin refresh token and
 * returns a new access token. 401 means the admin has to sign in again (12 h
 * absolute end, revoked, or a rotated token replayed); the cookie is gone by then.
 */
export default defineEventHandler(async (event) => {
  const refreshToken = readAdminRefreshToken(event);
  if (!refreshToken) {
    throw createError({ statusCode: 401, statusMessage: 'UNAUTHENTICATED', data: { code: 'UNAUTHENTICATED' } });
  }

  try {
    const result = await callApi<{ adminRefresh: ApiAdminAuthPayload }>(
      event,
      useRuntimeConfig(event),
      `mutation AdminSessionRefresh($input: AdminRefreshInput!) { adminRefresh(input: $input) { ${ADMIN_AUTH_PAYLOAD_SELECTION} } }`,
      { input: { refreshToken } },
    );
    return issueAdminSession(event, result.adminRefresh);
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode === 401) clearAdminRefreshCookie(event);
    throw error;
  }
});
