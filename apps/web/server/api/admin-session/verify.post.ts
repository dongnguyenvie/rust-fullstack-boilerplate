import { createError, defineEventHandler, getQuery, readBody } from 'h3';
import {
  ADMIN_AUTH_PAYLOAD_SELECTION,
  issueAdminSession,
  type ApiAdminAuthPayload,
} from '~/modules/admin/server/admin-session-api';
import type { AdminChallengeBody } from '~/modules/admin/session/admin-session-types';
import { callApi } from '~/modules/session/server/session-api';

/** API mutation per step: an enrolled admin verifies, a first sign-in confirms the new authenticator. */
const MUTATIONS = { verify: 'adminVerifyTotp', confirm: 'adminTotpConfirm' } as const;

/**
 * POST /api/admin-session/verify?step=verify|confirm — the TOTP step. Takes
 * the challenge and a 6-digit or recovery code, keeps the refresh token in the
 * admin cookie and returns the access token (plus the recovery codes, once,
 * after enrolment).
 */
export default defineEventHandler(async (event) => {
  const step = getQuery(event).step === 'confirm' ? 'confirm' : 'verify';
  const body = await readBody<Partial<AdminChallengeBody> | undefined>(event);
  if (typeof body?.challengeId !== 'string' || typeof body.code !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid TOTP request' });
  }

  const mutation = MUTATIONS[step];
  const result = await callApi<Record<string, ApiAdminAuthPayload>>(
    event,
    useRuntimeConfig(event),
    `mutation AdminSessionVerify($input: AdminVerifyTotpInput!) { ${mutation}(input: $input) { ${ADMIN_AUTH_PAYLOAD_SELECTION} } }`,
    { input: { challengeId: body.challengeId, code: body.code } },
  );
  return issueAdminSession(event, result[mutation]!);
});
