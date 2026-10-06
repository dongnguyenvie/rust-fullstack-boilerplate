import { defineEventHandler } from 'h3';
import { AdminSessionSignOutDocument } from '~/graphql/graphql';
import { clearAdminRefreshCookie, readAdminRefreshToken } from '~/modules/admin/server/admin-session-api';
import { callApi } from '~/modules/session/server/session-api';

/**
 * POST /api/admin-session/sign-out — ends this admin session. The browser
 * sends its admin access token, which names the session; the cookie is
 * cleared whatever the API answers.
 */
export default defineEventHandler(async (event) => {
  const hadSession = !!readAdminRefreshToken(event);
  clearAdminRefreshCookie(event);
  if (!hadSession) return { ok: true };

  try {
    await callApi(event, useRuntimeConfig(event), AdminSessionSignOutDocument);
  } catch {
    // Already expired or revoked: signed out either way.
  }
  return { ok: true };
});
