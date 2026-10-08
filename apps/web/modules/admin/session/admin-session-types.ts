/**
 * Shapes exchanged between the browser and the admin session routes
 * (server/api/admin-session/*). The refresh token never appears here.
 */
import type { AdminMeFieldsFragment, AdminSessionSetupTotpMutation, AdminSessionSignInMutation } from '~/graphql';

/** `AdminMe`: who is signed in and what their role allows (ADM-7). */
export type AdminProfile = AdminMeFieldsFragment;

/** What the browser keeps in memory after sign-in or refresh. */
export interface AdminClientSession {
  accessToken: string;
  /** Access-token expiry, epoch milliseconds. */
  expiresAt: number;
  admin: AdminProfile;
  /** Only right after the authenticator was confirmed: shown once. */
  recoveryCodes: string[] | null;
}

/** The password step's answer: the challenge, and whether this is the first sign-in (ACC-82). */
export type AdminSignInChallenge = AdminSessionSignInMutation['adminSignIn'];

/** The otpauth URI and secret to enrol the authenticator. */
export type AdminTotpSetup = AdminSessionSetupTotpMutation['adminSetupTotp'];

/** Bodies of the admin session routes. */
export interface AdminSignInBody {
  email: string;
  password: string;
}

export interface AdminChallengeBody {
  challengeId: string;
  code?: string;
}
