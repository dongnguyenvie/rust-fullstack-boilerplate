import { createError, defineEventHandler, readBody } from 'h3';
import { AdminSessionSetupTotpDocument } from '~/graphql/graphql';
import type { AdminChallengeBody, AdminTotpSetup } from '~/modules/admin/session/admin-session-types';
import { callApi } from '~/modules/session/server/session-api';

/** POST /api/admin-session/totp-setup — first sign-in: the otpauth URI to scan (ACC-82). */
export default defineEventHandler(async (event): Promise<AdminTotpSetup> => {
  const body = await readBody<Partial<AdminChallengeBody> | undefined>(event);
  if (typeof body?.challengeId !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid TOTP setup request' });
  }

  const result = await callApi(
    event,
    useRuntimeConfig(event),
    AdminSessionSetupTotpDocument,
    { input: { challengeId: body.challengeId } },
  );
  return result.adminSetupTotp;
});
