import { defineEventHandler, readBody } from 'h3';
import { AdminSessionSetupTotpDocument } from '~/graphql';
import { WebErrorCode } from '~/modules/graphql/graphql-errors';
import type { AdminChallengeBody, AdminTotpSetup } from '~/modules/admin/session/admin-session-types';
import { callApi, routeError } from '~/modules/session/server/session-api';

/** POST /api/admin-session/totp-setup — first sign-in: the otpauth URI to scan (ACC-82). */
export default defineEventHandler(async (event): Promise<AdminTotpSetup> => {
  const body = await readBody<Partial<AdminChallengeBody> | undefined>(event);
  if (typeof body?.challengeId !== 'string') {
    throw routeError(400, WebErrorCode.INVALID_REQUEST);
  }

  const result = await callApi(
    event,
    useRuntimeConfig(event),
    AdminSessionSetupTotpDocument,
    { input: { challengeId: body.challengeId } },
  );
  return result.adminSetupTotp;
});
