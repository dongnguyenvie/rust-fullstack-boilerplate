/**
 * Shapes exchanged between the browser and the Nuxt session routes
 * (server/api/session/*). The refresh token never appears here: it only ever
 * travels between the session routes and the API, and sits in an httpOnly
 * cookie in between.
 */

/** What the browser keeps in memory after sign-in or refresh. */
export interface ClientSession {
  accessToken: string;
  /** Access-token expiry, epoch milliseconds. */
  expiresAt: number;
  userId: string;
  /** API `MemberStatus`, e.g. `ONBOARDING` sends the member to onboarding. */
  memberStatus: string;
  /** Account created by this sign-in. */
  isNewUser: boolean;
  /** The member must accept the current ToS / Privacy before anything else (ACC-27). */
  needsConsent: boolean;
}

/** Sign-in methods and the API mutation each one maps to (ACC-10, ACC-13, ACC-103). */
export const SIGN_IN_MUTATIONS = {
  emailOtp: 'verifyEmailOtp',
  /** ACC-150: the SMS code. */
  phoneOtp: 'verifyPhoneOtp',
  google: 'signInWithGoogle',
  apple: 'signInWithApple',
  facebook: 'signInWithFacebook',
  /** ACC-103: the `restoreToken` from an `ACCOUNT_PENDING_DELETION` sign-in. */
  restore: 'restoreAccount',
} as const;

export type SignInMethod = keyof typeof SIGN_IN_MUTATIONS;

/** Body of POST /api/session/sign-in. `input` is the mutation input minus `device`. */
export interface SignInRequest {
  method: SignInMethod;
  input: Record<string, unknown>;
}

/** The session's device (ACC-33), sent with every sign-in. */
export interface SessionDevice {
  deviceId: string;
  platform: 'WEB';
  deviceName: string;
}

/**
 * Error body of a session route: the API's domain code and its extras
 * (`extensions.originalError`, ACC-91) passed through, so the sign-in screen
 * can show `OTP_INVALID` / `attemptsLeft` etc. as it would from the API.
 */
export interface SessionErrorData {
  code: string;
  extensions?: Record<string, unknown>;
}
