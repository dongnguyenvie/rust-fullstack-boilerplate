import { randomBytes } from 'node:crypto';
import { createGuardrails, generateSync } from 'otplib';
import { E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD } from '../env';
import type { E2eApp } from './app';
import { Client } from './client';

// Domain-neutral accounts (ENG-565): callers, member sign-in and the seeded admin. A fork keeps this
// file as it is; product flows (onboarding, profiles) live in their own support file.

const REQUEST_OTP = `mutation($input: RequestEmailOtpInput!) { requestEmailOtp(input: $input) { challenge { challengeId } } }`;
const VERIFY_OTP = `mutation($input: VerifyEmailOtpInput!) {
  verifyEmailOtp(input: $input) { session { accessToken refreshToken isNewUser needsConsent user { id status } } }
}`;

export const ADMIN_SIGN_IN = `mutation($input: AdminSignInInput!) { adminSignIn(input: $input) { challengeId totpRequired totpSetupRequired } }`;
export const ADMIN_SETUP_TOTP = `mutation($input: AdminSetupTotpInput!) { adminSetupTotp(input: $input) { secret otpauthUri } }`;
export const ADMIN_CONFIRM_TOTP = `mutation($input: AdminConfirmTotpInput!) { adminConfirmTotp(input: $input) { session { accessToken refreshToken recoveryCodes admin { email role totpEnabled } } } }`;
export const ADMIN_VERIFY_TOTP = `mutation($input: AdminVerifyTotpInput!) { adminVerifyTotp(input: $input) { session { accessToken refreshToken admin { email role totpEnabled } } } }`;

let nextIp = 1;
/** A fresh forwarded IP per caller, so the per-IP OTP cap never couples two tests. */
export const newClient = (app: E2eApp) =>
  new Client(app.url, `10.77.${Math.floor(nextIp / 250)}.${(nextIp++ % 250) + 1}`);

export const uniqueEmail = (label: string) => `${label}-${randomBytes(4).toString('hex')}@e2e.test`;

/** Email-OTP sign-in with consent (ACC-1..11); the code is read from the mail sink. */
export async function signUp(app: E2eApp, client: Client, email: string) {
  const mailed = app.mail.sent.length;
  const { requestEmailOtp } = await client.ok(REQUEST_OTP, { input: { email } });
  const code = await app.mail.otpFor(email, mailed);
  const { verifyEmailOtp } = await client.ok(VERIFY_OTP, {
    input: {
      challengeId: requestEmailOtp.challenge.challengeId,
      code,
      consent: { termsVersion: '1', privacyVersion: '1' },
      device: { deviceId: client.deviceId, platform: 'IOS', deviceName: 'e2e', appVersion: '1.0.0' },
    },
  });
  const { session } = verifyEmailOtp;
  client.accessToken = session.accessToken;
  client.refreshToken = session.refreshToken;
  client.userId = session.user.id;
  return session;
}

/** Enrolled secrets are 10 bytes, under otplib's default 16-byte minimum (admin-totp.service.ts). */
export const totpCode = (secret: string) =>
  generateSync({ secret, guardrails: createGuardrails({ MIN_SECRET_BYTES: 10 }) });

/**
 * Signs the seeded admin in with a client that holds its access token. `bootApp()` resets the
 * admin's authenticator (ENG-566), so every suite starts at enrolment: password, TOTP setup, confirm.
 */
export async function signInAdmin(app: E2eApp) {
  const admin = newClient(app);
  const { adminSignIn } = await admin.ok(ADMIN_SIGN_IN, {
    input: { email: E2E_ADMIN_EMAIL, password: E2E_ADMIN_PASSWORD },
  });
  if (!adminSignIn.totpSetupRequired)
    throw new Error('The seeded admin is already enrolled: was bootApp() skipped?');
  const { secret } = (await admin.ok(ADMIN_SETUP_TOTP, { input: { challengeId: adminSignIn.challengeId } }))
    .adminSetupTotp;
  const { session } = (
    await admin.ok(ADMIN_CONFIRM_TOTP, {
      input: { challengeId: adminSignIn.challengeId, code: totpCode(secret) },
    })
  ).adminConfirmTotp;
  admin.accessToken = session.accessToken;
  admin.refreshToken = session.refreshToken;
  return { client: admin, secret: secret as string };
}
