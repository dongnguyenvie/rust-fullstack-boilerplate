import { deleteCookie, getCookie, setCookie, type H3Event } from 'h3';
import type { AdminClientSession, AdminProfile } from '../session/admin-session-types';

/**
 * Server-side half of the admin session, used by server/api/admin-session/*.
 * Same split as the member session (modules/session/server): only these routes
 * see the admin refresh token, kept in its own httpOnly cookie so admin and
 * member sessions never mix (ADM-1, ACC-84).
 */

const REFRESH_COOKIE = 'hf_admin_refresh';
const COOKIE_PATH = '/api/admin-session';

/** `AdminAuthPayload` (admin.md API), as far as the session routes read it. */
export interface ApiAdminAuthPayload {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  admin: AdminProfile;
  recoveryCodes?: string[] | null;
}

export const ADMIN_AUTH_PAYLOAD_SELECTION =
  'accessToken accessTokenExpiresAt refreshToken refreshTokenExpiresAt recoveryCodes admin { id email role permissions totpEnabled mustChangePassword }';

/** Stores the refresh token until the session's absolute end (12 h, ACC-84) and returns what the browser may hold. */
export function issueAdminSession(event: H3Event, payload: ApiAdminAuthPayload): AdminClientSession {
  const maxAge = Math.max(0, Math.floor((new Date(payload.refreshTokenExpiresAt).getTime() - Date.now()) / 1000));
  setCookie(event, REFRESH_COOKIE, payload.refreshToken, {
    httpOnly: true,
    sameSite: 'strict',
    secure: !import.meta.dev,
    path: COOKIE_PATH,
    maxAge,
  });
  return {
    accessToken: payload.accessToken,
    expiresAt: new Date(payload.accessTokenExpiresAt).getTime(),
    admin: payload.admin,
    recoveryCodes: payload.recoveryCodes ?? null,
  };
}

export function readAdminRefreshToken(event: H3Event): string | undefined {
  return getCookie(event, REFRESH_COOKIE);
}

export function clearAdminRefreshCookie(event: H3Event) {
  deleteCookie(event, REFRESH_COOKIE, { path: COOKIE_PATH });
}
