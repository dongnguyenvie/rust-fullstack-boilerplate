import type { TypedDocumentNode } from '@graphql-typed-document-node/core';
import { defineEventHandler, readBody, type H3Event } from 'h3';
import {
  SessionSignInAppleDocument,
  SessionSignInEmailOtpDocument,
  SessionSignInFacebookDocument,
  SessionSignInGoogleDocument,
  SessionSignInPhoneOtpDocument,
  SessionSignInRestoreDocument,
} from '~/graphql';
import { WebErrorCode } from '~/modules/graphql/graphql-errors';
import { callApi, issueSession, routeError, type ApiAuthPayload } from '~/modules/session/server/session-api';
import { SIGN_IN_METHODS, type SignInMethod, type SignInRequest } from '~/modules/session/session-types';

/** The API mutation behind a sign-in method: runs its typed document and reads the `AuthPayload` out of the result. */
type SignInOperation = (event: H3Event, input: Record<string, unknown>) => Promise<ApiAuthPayload>;

/** `pick` is typed against the document's result, so renaming a mutation or its output in the API breaks the typecheck. */
function operation<R, V extends { input: unknown }>(document: TypedDocumentNode<R, V>, pick: (result: R) => ApiAuthPayload): SignInOperation {
  // The body's `input` is untrusted JSON; the API validates it against the mutation's input type.
  return async (event, input) => pick(await callApi(event, useRuntimeConfig(event), document, { input } as V));
}

/** Sign-in methods and the API mutation each one maps to (ACC-10, ACC-13, ACC-103, ACC-150). */
const SIGN_IN_OPERATIONS: Record<SignInMethod, SignInOperation> = {
  emailOtp: operation(SessionSignInEmailOtpDocument, (r) => r.verifyEmailOtp.session),
  phoneOtp: operation(SessionSignInPhoneOtpDocument, (r) => r.verifyPhoneOtp.session),
  google: operation(SessionSignInGoogleDocument, (r) => r.signInWithGoogle.session),
  apple: operation(SessionSignInAppleDocument, (r) => r.signInWithApple.session),
  facebook: operation(SessionSignInFacebookDocument, (r) => r.signInWithFacebook.session),
  /** ACC-103: the `restoreToken` from an `ACCOUNT_PENDING_DELETION` sign-in. */
  restore: operation(SessionSignInRestoreDocument, (r) => r.restoreAccount.session),
};

/**
 * POST /api/session/sign-in — finishes a member sign-in (verified email OTP,
 * Google or Apple id token) through the matching API mutation, keeps the
 * refresh token in the cookie and returns the access token.
 */
export default defineEventHandler(async (event) => {
  const body = await readBody<SignInRequest | undefined>(event);
  if (!body || !SIGN_IN_METHODS.includes(body.method) || typeof body.input !== 'object' || body.input === null) {
    throw routeError(400, WebErrorCode.INVALID_REQUEST);
  }

  return issueSession(event, await SIGN_IN_OPERATIONS[body.method](event, body.input));
});
