import { createError, defineEventHandler, readBody } from 'h3';
import { AUTH_PAYLOAD_SELECTION, callApi, issueSession, type ApiAuthPayload } from '~/modules/session/server/session-api';
import { SIGN_IN_MUTATIONS, type SignInRequest } from '~/modules/session/session-types';

/**
 * POST /api/session/sign-in — finishes a member sign-in (verified email OTP,
 * Google or Apple id token) through the matching API mutation, keeps the
 * refresh token in the cookie and returns the access token.
 */
export default defineEventHandler(async (event) => {
  const body = await readBody<SignInRequest | undefined>(event);
  const mutation = body && SIGN_IN_MUTATIONS[body.method];
  if (!mutation || typeof body.input !== 'object' || body.input === null) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid sign-in request' });
  }

  const inputType = `${mutation[0]!.toUpperCase()}${mutation.slice(1)}Input`;
  const result = await callApi<Record<string, ApiAuthPayload>>(
    event,
    useRuntimeConfig(event),
    `mutation SessionSignIn($input: ${inputType}!) { ${mutation}(input: $input) { ${AUTH_PAYLOAD_SELECTION} } }`,
    { input: body.input },
  );
  return issueSession(event, result[mutation]!);
});
