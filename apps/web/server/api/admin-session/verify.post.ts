import { defineEventHandler, getQuery, readBody } from 'h3';
import { AdminSessionConfirmDocument, AdminSessionVerifyDocument } from '~/graphql';
import { WebErrorCode } from '~/core/graphql/graphql-errors';
import { issueAdminSession } from '~/modules/admin/session/server/admin-session-api';
import type { AdminChallengeBody } from '~/modules/admin/session/admin-session-types';
import { callApi, routeError } from '~/core/session/server/session-api';

/**
 * POST /api/admin-session/verify?step=verify|confirm — the TOTP step (an enrolled admin
 * verifies, a first sign-in confirms the new authenticator). Takes
 * the challenge and a 6-digit or recovery code, keeps the refresh token in the
 * admin cookie and returns the access token (plus the recovery codes, once,
 * after enrolment).
 */
export default defineEventHandler(async (event) => {
  const step = getQuery(event).step === 'confirm' ? 'confirm' : 'verify';
  const body = await readBody<Partial<AdminChallengeBody> | undefined>(event);
  if (typeof body?.challengeId !== 'string' || typeof body.code !== 'string') {
    throw routeError(400, WebErrorCode.INVALID_REQUEST);
  }

  const variables = { input: { challengeId: body.challengeId, code: body.code } };
  const config = useRuntimeConfig(event);
  // One call per branch keeps each result typed against its own document.
  const payload =
    step === 'confirm'
      ? (await callApi(event, config, AdminSessionConfirmDocument, variables)).adminConfirmTotp.session
      : (await callApi(event, config, AdminSessionVerifyDocument, variables)).adminVerifyTotp.session;
  return issueAdminSession(event, payload);
});
