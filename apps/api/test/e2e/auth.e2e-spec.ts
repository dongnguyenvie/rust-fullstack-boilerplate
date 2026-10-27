import { bootApp, type E2eApp } from './support/app';
import { newClient, signUp, uniqueEmail } from './support/accounts';

const REFRESH = `mutation($input: RefreshSessionInput!) { refreshSession(input: $input) { session { accessToken refreshToken } } }`;
const ME = `query { me { me { id email status } } }`;

describe('e2e: email-OTP sign-in (ENG-453)', () => {
  let app: E2eApp;

  beforeAll(async () => {
    app = await bootApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it('signs a new member in with consent, rotates the refresh token and signs out', async () => {
    const client = newClient(app);
    const email = uniqueEmail('auth');
    const session = await signUp(app, client, email);

    expect(session.isNewUser).toBe(true);
    expect(session.needsConsent).toBe(false);
    expect(session.user.status).toBe('ONBOARDING');
    const consents = await app.prisma.consent.findMany({ where: { userId: session.user.id } });
    expect(consents.length).toBeGreaterThan(0);

    const me = await client.ok(ME);
    expect(me.me.me).toMatchObject({ id: session.user.id, email });

    // Refresh rotation: the new pair works, the spent refresh token is rejected.
    const oldRefresh = client.refreshToken!;
    const rotated = await client.ok(REFRESH, {
      input: { deviceId: client.deviceId, refreshToken: oldRefresh },
    });
    const next = rotated.refreshSession.session;
    expect(next.refreshToken).not.toBe(oldRefresh);
    const reuse = await newClient(app).request(REFRESH, {
      input: { deviceId: client.deviceId, refreshToken: oldRefresh },
    });
    expect(reuse.errors?.length).toBeGreaterThan(0);

    // Reusing a spent token is treated as theft (ACC): the session family is revoked, so the new token fails too.
    const afterTheft = await newClient(app).request(REFRESH, {
      input: { deviceId: client.deviceId, refreshToken: next.refreshToken },
    });
    expect(afterTheft.errors?.length).toBeGreaterThan(0);
  });

  it('signs out: the access token stops working', async () => {
    const client = newClient(app);
    await signUp(app, client, uniqueEmail('signout'));
    expect((await client.ok(`mutation { signOut { ok } }`)).signOut.ok).toBe(true);
    expect(await client.errorCode(ME)).toBe('UNAUTHENTICATED');
  });
});
