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

/** The API mutation behind a sign-in method: its typed document and the result field that holds the `AuthPayload`. */
interface SignInOperation {
  document: TypedDocumentNode<Record<string, ApiAuthPayload>, { input: Record<string, unknown> }>;
  field: string;
}

/** `field` must be a key of the document's result, so renaming a mutation in the API breaks the typecheck. */
function operation<R extends Record<string, ApiAuthPayload>, V>(
  document: TypedDocumentNode<R, V>,
  field: keyof R & string,
): SignInOperation {
  return { document: document as unknown as SignInOperation['document'], field };
}

/** Sign-in methods and the API mutation each one maps to (ACC-10, ACC-13, ACC-103, ACC-150). */
const SIGN_IN_OPERATIONS: Record<SignInMethod, SignInOperation> = {
  emailOtp: operation(SessionSignInEmailOtpDocument, 'verifyEmailOtp'),
  phoneOtp: operation(SessionSignInPhoneOtpDocument, 'verifyPhoneOtp'),
  google: operation(SessionSignInGoogleDocument, 'signInWithGoogle'),
  apple: operation(SessionSignInAppleDocument, 'signInWithApple'),
  facebook: operation(SessionSignInFacebookDocument, 'signInWithFacebook'),
  /** ACC-103: the `restoreToken` from an `ACCOUNT_PENDING_DELETION` sign-in. */
  restore: operation(SessionSignInRestoreDocument, 'restoreAccount'),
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
  return issueSession(event, result[signIn.field]!);
});
