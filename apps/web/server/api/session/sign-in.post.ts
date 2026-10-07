import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { createError, defineEventHandler, readBody } from 'h3';
import {
  SessionSignInAppleDocument,
  SessionSignInEmailOtpDocument,
  SessionSignInFacebookDocument,
  SessionSignInGoogleDocument,
  SessionSignInPhoneOtpDocument,
  SessionSignInRestoreDocument,
} from '~/graphql/graphql';
import { callApi, issueSession, type ApiAuthPayload } from '~/modules/session/server/session-api';
import { SIGN_IN_METHODS, type SignInMethod, type SignInRequest } from '~/modules/session/session-types';

/** The API mutation behind a sign-in method: its typed document and how to read the `AuthPayload` out of the result. */
interface SignInOperation {
  document: TypedDocumentNode<unknown, { input: Record<string, unknown> }>;
  pick: (result: never) => ApiAuthPayload;
}

/** `pick` is typed against the document's result, so renaming a mutation or its output in the API breaks the typecheck. */
function operation<R, V>(document: TypedDocumentNode<R, V>, pick: (result: R) => ApiAuthPayload): SignInOperation {
  return { document: document as unknown as SignInOperation['document'], pick: pick as SignInOperation['pick'] };
}

/** Sign-in methods and the API mutation each one maps to (ACC-10, ACC-13, ACC-103, ACC-150). */
const SIGN_IN_OPERATIONS: Record<SignInMethod, SignInOperation> = {
  emailOtp: operation(SessionSignInEmailOtpDocument, (r) => r.verifyEmailOtp.session),
  phoneOtp: operation(SessionSignInPhoneOtpDocument, (r) => r.verifyPhoneOtp.session),
  google: operation(SessionSignInGoogleDocument, (r) => r.signInWithGoogle.session),
  apple: operation(SessionSignInAppleDocument, (r) => r.signInWithApple.session),
  facebook: operation(SessionSignInFacebookDocument, (r) => r.signInWithFacebook.session),
  /** ACC-103: the `restoreToken` from an `ACCOUNT_PENDING_DELETION` sign-in. */
  restore: operation(SessionSignInRestoreDocument, (r) => r.restoreAccount),
};

/**
 * POST /api/session/sign-in — finishes a member sign-in (verified email OTP,
 * Google or Apple id token) through the matching API mutation, keeps the
 * refresh token in the cookie and returns the access token.
 */
export default defineEventHandler(async (event) => {
  const body = await readBody<SignInRequest | undefined>(event);
  if (!body || !SIGN_IN_METHODS.includes(body.method) || typeof body.input !== 'object' || body.input === null) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid sign-in request' });
  }

  const signIn = SIGN_IN_OPERATIONS[body.method];
  const result = await callApi(event, useRuntimeConfig(event), signIn.document, { input: body.input });
  return issueSession(event, signIn.pick(result as never));
});
