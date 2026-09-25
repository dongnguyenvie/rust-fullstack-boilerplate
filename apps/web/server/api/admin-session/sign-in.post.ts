import { createError, defineEventHandler, readBody } from 'h3';
import type { AdminSignInBody, AdminSignInChallenge } from '~/modules/admin/session/admin-session-types';
import { callApi } from '~/modules/session/server/session-api';

/**
 * POST /api/admin-session/sign-in — the password step (ACC-81). Answers the
 * challenge for the TOTP step, or for enrolment on the first sign-in. No
 * session exists yet, so nothing is stored.
 */
export default defineEventHandler(async (event): Promise<AdminSignInChallenge> => {
  const body = await readBody<Partial<AdminSignInBody> | undefined>(event);
  if (typeof body?.email !== 'string' || typeof body.password !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid sign-in request' });
  }

  const result = await callApi<{ adminSignIn: AdminSignInChallenge }>(
    event,
    useRuntimeConfig(event),
    'mutation AdminSessionSignIn($input: AdminSignInInput!) { adminSignIn(input: $input) { challengeId totpSetupRequired } }',
    { input: { email: body.email, password: body.password } },
  );
  return result.adminSignIn;
});
