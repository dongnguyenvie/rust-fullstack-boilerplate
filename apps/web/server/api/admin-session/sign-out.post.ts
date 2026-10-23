import { defineEventHandler } from 'h3';
import { AdminSignOutDocument } from '~/graphql';
import {
  clearAdminRefreshCookie,
  readAdminRefreshToken,
} from '~/features/admin/session/server/admin-session-api';
import { callApi } from '~/core/session/server/session-api';
import { useRuntimeConfig } from '#imports';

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
    await callApi(event, useRuntimeConfig(event), AdminSignOutDocument);
  } catch {
    // Already expired or revoked: signed out either way.
  }
  return { ok: true };
});
