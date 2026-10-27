import { E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD } from './env';
import {
  ADMIN_CONFIRM_TOTP,
  ADMIN_SETUP_TOTP,
  ADMIN_SIGN_IN,
  ADMIN_VERIFY_TOTP,
  newClient,
  signUp,
  totpCode,
  uniqueEmail,
} from './support/accounts';
import { bootApp, type E2eApp } from './support/app';

const ADMIN_ME = `query { adminMe { admin { email } } }`;

describe('e2e: admin sign-in with TOTP (ENG-457)', () => {
  let app: E2eApp;

  beforeAll(async () => {
    app = await bootApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('enrols an authenticator on first sign-in and verifies it on the next', async () => {
    const admin = newClient(app);

    // First sign-in: the seeded admin has no authenticator yet (ACC-82; bootApp resets it, ENG-566).
    const first = (
      await admin.ok(ADMIN_SIGN_IN, { input: { email: E2E_ADMIN_EMAIL, password: E2E_ADMIN_PASSWORD } })
    ).adminSignIn;
    expect(first).toMatchObject({ totpRequired: true, totpSetupRequired: true });
    expect(
      await newClient(app).errorCode(ADMIN_SIGN_IN, {
        input: { email: E2E_ADMIN_EMAIL, password: 'not-the-password-1' },
      }),
    ).not.toBeNull();

    const { secret } = (await admin.ok(ADMIN_SETUP_TOTP, { input: { challengeId: first.challengeId } }))
      .adminSetupTotp;
    const enrolled = (
      await admin.ok(ADMIN_CONFIRM_TOTP, {
        input: { challengeId: first.challengeId, code: totpCode(secret) },
      })
    ).adminConfirmTotp.session;
    expect(enrolled.admin).toMatchObject({ email: E2E_ADMIN_EMAIL, totpEnabled: true });
    expect(enrolled.recoveryCodes.length).toBeGreaterThan(0);

    // Second sign-in goes to the verify step; a wrong code is refused, the right one opens a session.
    const second = (
      await admin.ok(ADMIN_SIGN_IN, { input: { email: E2E_ADMIN_EMAIL, password: E2E_ADMIN_PASSWORD } })
    ).adminSignIn;
    expect(second).toMatchObject({ totpRequired: true, totpSetupRequired: false });
    const wrong = totpCode(secret) === '000000' ? '111111' : '000000';
    expect(
      await admin.errorCode(ADMIN_VERIFY_TOTP, { input: { challengeId: second.challengeId, code: wrong } }),
    ).not.toBeNull();
    const session = (
      await admin.ok(ADMIN_VERIFY_TOTP, {
        input: { challengeId: second.challengeId, code: totpCode(secret) },
      })
    ).adminVerifyTotp.session;
    admin.accessToken = session.accessToken;
    expect((await admin.ok(ADMIN_ME)).adminMe.admin.email).toBe(E2E_ADMIN_EMAIL);
  });

  it('refuses a member token on admin operations', async () => {
    const member = newClient(app);
    await signUp(app, member, uniqueEmail('adm-nobody'));
    expect(await member.errorCode(ADMIN_ME)).not.toBeNull();
  });
});
