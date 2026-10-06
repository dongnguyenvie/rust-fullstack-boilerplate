import { defineEventHandler } from 'h3';
import { SessionSignOutDocument } from '~/graphql/graphql';
import { callApi, clearRefreshCookie, readRefreshToken } from '~/modules/session/server/session-api';

/**
 * POST /api/session/sign-out — ends this browser's session only (WEB-13,
 * ACC-37). The browser sends its access token, which names the session; the
 * cookie is cleared whatever the API answers, so sign-out always works locally.
 */
export default defineEventHandler(async (event) => {
  const hadSession = !!readRefreshToken(event);
  clearRefreshCookie(event);
  if (!hadSession) return { ok: true };

  try {
    await callApi(event, useRuntimeConfig(event), SessionSignOutDocument);
  } catch {
    // An expired or already revoked session is signed out as far as the member is concerned.
  }
  return { ok: true };
});
