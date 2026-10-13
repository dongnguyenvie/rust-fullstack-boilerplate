import { defineEventHandler, readBody } from 'h3';
import { AdminSessionSignInDocument } from '~/graphql';
import { WebErrorCode } from '~/modules/graphql/graphql-errors';
import type { AdminSignInBody, AdminSignInChallenge } from '~/modules/admin/session/admin-session-types';
import { callApi, routeError } from '~/modules/session/server/session-api';

/**
 * POST /api/admin-session/sign-in — the password step (ACC-81). Answers the
 * challenge for the TOTP step, or for enrolment on the first sign-in. No
 * session exists yet, so nothing is stored.
 */
export default defineEventHandler(async (event): Promise<AdminSignInChallenge> => {
  const body = await readBody<Partial<AdminSignInBody> | undefined>(event);
  if (typeof body?.email !== 'string' || typeof body.password !== 'string') {
    throw routeError(400, WebErrorCode.INVALID_REQUEST);
  }

  const result = await callApi(
    event,
    useRuntimeConfig(event),
    AdminSessionSignInDocument,
    { input: { email: body.email, password: body.password } },
  );
  return result.adminSignIn;
});
