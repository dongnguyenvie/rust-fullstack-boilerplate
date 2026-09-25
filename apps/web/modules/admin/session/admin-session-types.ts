/**
 * Shapes exchanged between the browser and the admin session routes
 * (server/api/admin-session/*). The refresh token never appears here.
 */

/** `AdminMe`: who is signed in and what their role allows (ADM-7). */
export interface AdminProfile {
  id: string;
  email: string;
  /** `RoleName` value: `admin` or `moderator`. */
  role: string;
  /** `resource:verb` keys from the RBAC catalog in `@repo/core`. */
  permissions: string[];
  totpEnabled: boolean;
  mustChangePassword: boolean;
}

/** What the browser keeps in memory after sign-in or refresh. */
export interface AdminClientSession {
  accessToken: string;
  /** Access-token expiry, epoch milliseconds. */
  expiresAt: number;
  admin: AdminProfile;
  /** Only right after the authenticator was confirmed: shown once. */
  recoveryCodes: string[] | null;
}

/** `AdminSignInPayload`: the password step's answer. */
export interface AdminSignInChallenge {
  challengeId: string;
  /** First sign-in: scan the QR and confirm a code before anything else (ACC-82). */
  totpSetupRequired: boolean;
}

/** `AdminTotpSetupPayload`. */
export interface AdminTotpSetup {
  otpauthUri: string;
  secret: string;
}

/** Bodies of the admin session routes. */
export interface AdminSignInBody {
  email: string;
  password: string;
}

export interface AdminChallengeBody {
  challengeId: string;
  code?: string;
}
