import { AuthErrorCode, AuthProvider, FacebookTokenKind, MemberStatus, DAY_MS } from '@repo/core';
import {
  buildUser,
  createEventsSpy,
  createPrismaMock,
  createRedisServiceFake,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  type PrismaMock,
} from '@test/index';
import type { RedisService } from '@core/redis/redis.service';
import { AUTH_EVENTS } from '../auth.events';
import { AuthError } from '@core/auth/auth.errors';
import { phoneUserEmail } from '@shared/utils/email.util';
import { MemberAuthService } from './member-auth.service';

// jose ships ESM only; the verifiers are mocked here, so the import is stubbed.
jest.mock('jose', () => ({}));
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn() }));

const consent = { termsVersion: '1', privacyVersion: '1' };
const device = { deviceId: 'dev-1', platform: 'IOS', appVersion: '1.0' };
const meta = { ip: '1.1.1.1', userAgent: 'ua' };
const ctx = { consent, device, meta };
const session = { sessionId: 's1', accessToken: 'at', refreshToken: 'rt', accessTokenExpiresAt: TEST_NOW };

const codeOf = async (p: Promise<unknown>) => {
  const e = (await p.catch((x) => x)) as AuthError;
  return e.code;
};

describe('MemberAuthService', () => {
  let prisma: PrismaMock;
  let redis: RedisService;
  let events: ReturnType<typeof createEventsSpy>;
  let service: MemberAuthService;
  const otp = { request: jest.fn(), verify: jest.fn() };
  const phoneOtp = { request: jest.fn(), verify: jest.fn(), allowedCountries: jest.fn() };
  const tokens = { verifyGoogle: jest.fn(), verifyFacebook: jest.fn(), verifyApple: jest.fn() };
  const sessions = {
    create: jest.fn(),
    refresh: jest.fn(),
    revoke: jest.fn(),
    revokeOwn: jest.fn(),
    revokeAllForUser: jest.fn(),
    listActive: jest.fn(),
  };
  const consents = { assertCurrent: jest.fn(), hasCurrent: jest.fn(), record: jest.fn(), accept: jest.fn() };
  const appleGrant = { exchangeCode: jest.fn() };
  const banList = { isBanned: jest.fn() };
  const appeals = { forBanList: jest.fn(), forUser: jest.fn() };

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    redis = createRedisServiceFake();
    events = createEventsSpy();
    banList.isBanned.mockResolvedValue(false);
    appeals.forBanList.mockResolvedValue({});
    appeals.forUser.mockResolvedValue({});
    sessions.create.mockResolvedValue(session);
    consents.assertCurrent.mockResolvedValue(undefined);
    consents.hasCurrent.mockResolvedValue(true);
    prisma.identity.findUnique.mockResolvedValue(null);
    prisma.identity.findFirst.mockResolvedValue(null);
    prisma.user.create.mockImplementation((async ({ data }: { data: Record<string, unknown> }) =>
      buildUser({ ...(data as object), status: 'ONBOARDING' } as never)) as never);
    service = new MemberAuthService(
      prisma,
      otp as never,
      phoneOtp as never,
      tokens as never,
      sessions as never,
      consents as never,
      redis,
      appleGrant as never,
      events,
      banList,
      appeals,
    );
  });
  afterEach(useRealClock);

  const googleUser = { subject: 'g1', email: 'Ann@Gmail.com', emailVerified: true, name: 'Ann' };

  describe('email OTP', () => {
    it('ACC-2: request is delegated with locale and ip', async () => {
      otp.request.mockResolvedValue({ challengeId: 'c' });
      await service.requestEmailOtp('a@b.co', 'vi', '9.9.9.9');
      expect(otp.request).toHaveBeenCalledWith('a@b.co', 'vi', '9.9.9.9');
    });

    it('ACC-10: a first sign-in creates the user, records consent and starts a session', async () => {
      otp.verify.mockResolvedValue('a@b.co');
      const res = await service.verifyEmailOtp('c', '123456', ctx);
      expect(res).toMatchObject({
        accessToken: 'at',
        refreshToken: 'rt',
        isNewUser: true,
        needsConsent: false,
      });
      expect(res.user).toMatchObject({ email: 'a@b.co', status: MemberStatus.ONBOARDING });
      expect(consents.assertCurrent).toHaveBeenCalledWith(consent);
      expect(consents.record).toHaveBeenCalledWith(
        expect.any(String),
        consent,
        expect.objectContaining({ platform: 'IOS', ip: '1.1.1.1' }),
        prisma,
      );
      expect(sessions.create).toHaveBeenCalledWith(res.user.id, device, meta);
      expect(events.named(AUTH_EVENTS.signedUp)).toEqual([
        { event: AUTH_EVENTS.signedUp, payload: { userId: res.user.id, method: 'email' } },
      ]);
    });

    it('ACC-25: a new user without consent is refused and no user row is created', async () => {
      otp.verify.mockResolvedValue('a@b.co');
      consents.assertCurrent.mockRejectedValue(new AuthError(AuthErrorCode.CONSENT_REQUIRED));
      expect(await codeOf(service.verifyEmailOtp('c', '1', { ...ctx, consent: undefined }))).toBe(
        AuthErrorCode.CONSENT_REQUIRED,
      );
      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(sessions.create).not.toHaveBeenCalled();
    });

    it('a failed code never reaches sign-in', async () => {
      otp.verify.mockRejectedValue(new AuthError(AuthErrorCode.OTP_INVALID));
      expect(await codeOf(service.verifyEmailOtp('c', '0', ctx))).toBe(AuthErrorCode.OTP_INVALID);
      expect(banList.isBanned).not.toHaveBeenCalled();
    });

    it('ACC-27: a returning user with outdated consent gets needsConsent', async () => {
      const user = buildUser({ id: 'u1', email: 'a@b.co' });
      otp.verify.mockResolvedValue('a@b.co');
      prisma.identity.findUnique.mockResolvedValue({ user } as never);
      consents.hasCurrent.mockResolvedValue(false);
      const res = await service.verifyEmailOtp('c', '1', { ...ctx, consent: undefined });
      expect(res).toMatchObject({ isNewUser: false, needsConsent: true });
      expect(events.named(AUTH_EVENTS.signedUp)).toHaveLength(0);
    });
  });

  describe('phone OTP (ACC-152)', () => {
    it('request returns challenge, resend time and the E.164 number only', async () => {
      phoneOtp.request.mockResolvedValue({
        challengeId: 'c',
        resendAvailableAt: TEST_NOW,
        phone: { e164: '+84912345678', country: 'VN', prefix: '849123' },
      });
      await expect(service.requestPhoneOtp('0912', 'VN', 'en', '1.1.1.1')).resolves.toEqual({
        challengeId: 'c',
        resendAvailableAt: TEST_NOW,
        phone: '+84912345678',
      });
    });

    it('lists the allowed countries with dial codes', () => {
      phoneOtp.allowedCountries.mockReturnValue(['VN']);
      expect(service.phoneCountries()).toEqual([{ code: 'VN', dialCode: '84' }]);
    });

    it('creates a phone-only user with a placeholder email that the API hides', async () => {
      phoneOtp.verify.mockResolvedValue('+84912345678');
      const res = await service.verifyPhoneOtp('c', '1', ctx);
      const data = (
        prisma.user.create.mock.calls[0]![0] as { data: { id: string; email: string; phone: string } }
      ).data;
      expect(data.phone).toBe('+84912345678');
      expect(data.email).toBe(phoneUserEmail(data.id));
      expect(res.user.email).toBeNull();
      expect(events.named(AUTH_EVENTS.signedUp)[0]!.payload).toMatchObject({ method: 'phone' });
    });

    it('ACC-156: a banned phone is refused before anything is created', async () => {
      phoneOtp.verify.mockResolvedValue('+84912345678');
      banList.isBanned.mockResolvedValue(true);
      expect(await codeOf(service.verifyPhoneOtp('c', '1', ctx))).toBe(AuthErrorCode.ACCOUNT_BANNED);
      expect(banList.isBanned).toHaveBeenCalledWith({ email: null, subject: null, phone: '+84912345678' });
      expect(prisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('social sign-in (ACC-13..16)', () => {
    it('Google: creates the user with the verified email and identity', async () => {
      tokens.verifyGoogle.mockResolvedValue(googleUser);
      const res = await service.signInWithGoogle('tok', ctx);
      expect(res.isNewUser).toBe(true);
      const data = (prisma.user.create.mock.calls[0]![0] as { data: any }).data;
      expect(data.identities.create).toMatchObject({
        provider: AuthProvider.GOOGLE,
        providerUserId: 'g1',
        emailVerified: true,
      });
      expect(events.named(AUTH_EVENTS.signedUp)[0]!.payload).toMatchObject({ method: 'google' });
    });

    it('ACC-73: the ban list gets the canonical email and the provider subject', async () => {
      tokens.verifyGoogle.mockResolvedValue({ ...googleUser, email: 'A.n.n+x@gmail.com' });
      await service.signInWithGoogle('tok', ctx);
      expect(banList.isBanned).toHaveBeenCalledWith({
        email: 'ann@gmail.com',
        subject: 'google:g1',
        phone: null,
      });
    });

    it('ACC-13: an invalid token bubbles up as INVALID_ID_TOKEN', async () => {
      tokens.verifyGoogle.mockRejectedValue(new AuthError(AuthErrorCode.INVALID_ID_TOKEN));
      expect(await codeOf(service.signInWithGoogle('bad', ctx))).toBe(AuthErrorCode.INVALID_ID_TOKEN);
    });

    it('Facebook passes kind and nonce to the verifier', async () => {
      tokens.verifyFacebook.mockResolvedValue({
        subject: 'f1',
        email: 'f@b.co',
        emailVerified: true,
        name: 'F',
      });
      await service.signInWithFacebook('t', FacebookTokenKind.LIMITED_LOGIN, 'n', ctx);
      expect(tokens.verifyFacebook).toHaveBeenCalledWith('t', FacebookTokenKind.LIMITED_LOGIN, 'n');
    });

    it('ACC-16: a provider that gives no email cannot create an account', async () => {
      tokens.verifyApple.mockResolvedValue({ subject: 'a1', email: null, emailVerified: false, name: null });
      expect(await codeOf(service.signInWithApple('t', 'n', undefined, ctx))).toBe(
        AuthErrorCode.INVALID_ID_TOKEN,
      );
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('Apple: takes the name from the first-sign-in full name', async () => {
      tokens.verifyApple.mockResolvedValue({
        subject: 'a1',
        email: 'a@icloud.com',
        emailVerified: true,
        name: null,
      });
      await service.signInWithApple('t', 'n', { givenName: 'Ann', familyName: 'Lee' }, ctx);
      expect((prisma.user.create.mock.calls[0]![0] as { data: any }).data.name).toBe('Ann Lee');
    });

    it('ACC-17: an authorization code is exchanged and stored on the Apple identity', async () => {
      tokens.verifyApple.mockResolvedValue({
        subject: 'a1',
        email: 'a@icloud.com',
        emailVerified: true,
        name: null,
        audience: 'com.hf',
      });
      appleGrant.exchangeCode.mockResolvedValue('enc');
      await service.signInWithApple('t', 'n', undefined, ctx, 'auth-code');
      expect(appleGrant.exchangeCode).toHaveBeenCalledWith('auth-code', 'com.hf');
      expect(prisma.identity.updateMany).toHaveBeenCalledWith({
        where: { provider: AuthProvider.APPLE, providerUserId: 'a1' },
        data: { refreshTokenEnc: 'enc', clientId: 'com.hf' },
      });
    });

    it('ACC-17: a failed exchange stores nothing and does not fail the sign-in', async () => {
      tokens.verifyApple.mockResolvedValue({
        subject: 'a1',
        email: 'a@icloud.com',
        emailVerified: true,
        name: null,
        audience: 'com.hf',
      });
      appleGrant.exchangeCode.mockResolvedValue(null);
      await expect(service.signInWithApple('t', 'n', undefined, ctx, 'code')).resolves.toMatchObject({
        isNewUser: true,
      });
      expect(prisma.identity.updateMany).not.toHaveBeenCalled();
    });

    it('ACC-15: a verified email links a new identity to the existing user', async () => {
      const user = buildUser({ id: 'u1', name: 'Old' });
      tokens.verifyGoogle.mockResolvedValue(googleUser);
      prisma.identity.findFirst.mockResolvedValue({ user } as never);
      const res = await service.signInWithGoogle('t', { ...ctx, consent: undefined });
      expect(res).toMatchObject({ isNewUser: false });
      expect(prisma.identity.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ userId: 'u1', provider: AuthProvider.GOOGLE, providerUserId: 'g1' }),
      });
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('ACC-15: an unverified email never links accounts', async () => {
      tokens.verifyGoogle.mockResolvedValue({ ...googleUser, emailVerified: false });
      await service.signInWithGoogle('t', ctx);
      expect(prisma.identity.findFirst).not.toHaveBeenCalled();
      expect(prisma.user.create).toHaveBeenCalled();
    });

    it('fills a missing name from the provider', async () => {
      const user = buildUser({ id: 'u1', name: null });
      tokens.verifyGoogle.mockResolvedValue(googleUser);
      prisma.identity.findUnique.mockResolvedValue({ user } as never);
      prisma.user.update.mockResolvedValue({ ...user, name: 'Ann' } as never);
      const res = await service.signInWithGoogle('t', ctx);
      expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { name: 'Ann' } });
      expect(res.user.name).toBe('Ann');
    });
  });

  describe('bans, suspension, deletion', () => {
    beforeEach(() => tokens.verifyGoogle.mockResolvedValue(googleUser));
    const existing = (o: object) =>
      prisma.identity.findUnique.mockResolvedValue({ user: buildUser({ id: 'u1', ...o }) } as never);

    it('ACC-72: a banned-list hit refuses with the appeal offer and creates no session', async () => {
      banList.isBanned.mockResolvedValue(true);
      appeals.forBanList.mockResolvedValue({ appealable: true });
      const err = (await service.signInWithGoogle('t', ctx).catch((e) => e)) as AuthError;
      expect(err.code).toBe(AuthErrorCode.ACCOUNT_BANNED);
      expect(err.getResponse()).toMatchObject({ appealable: true });
      expect(sessions.create).not.toHaveBeenCalled();
    });

    it('MOD-81: a failing appeal lookup still gives the plain refusal', async () => {
      banList.isBanned.mockResolvedValue(true);
      appeals.forBanList.mockRejectedValue(new Error('db'));
      expect(await codeOf(service.signInWithGoogle('t', ctx))).toBe(AuthErrorCode.ACCOUNT_BANNED);
    });

    it('a banned member gets ACCOUNT_BANNED with the appeal fields of their account', async () => {
      existing({ status: MemberStatus.BANNED });
      appeals.forUser.mockResolvedValue({ appealable: false });
      const err = (await service.signInWithGoogle('t', ctx).catch((e) => e)) as AuthError;
      expect(err.code).toBe(AuthErrorCode.ACCOUNT_BANNED);
      expect(err.getResponse()).toMatchObject({ appealable: false });
      expect(appeals.forUser).toHaveBeenCalledWith('u1');
    });

    it('a suspended member gets ACCOUNT_SUSPENDED with the end date kept', async () => {
      const until = new Date(TEST_NOW.getTime() + DAY_MS);
      existing({ status: MemberStatus.SUSPENDED, suspendedUntil: until });
      const err = (await service.signInWithGoogle('t', ctx).catch((e) => e)) as AuthError;
      expect(err.code).toBe(AuthErrorCode.ACCOUNT_SUSPENDED);
      expect(err.getResponse()).toMatchObject({ until: until.toISOString() });
    });

    it('ACC-62: a deleted member in the grace period gets a restore token redeemable once', async () => {
      existing({
        status: MemberStatus.DELETED,
        deletedAt: new Date(TEST_NOW.getTime() - DAY_MS),
        purgeAfter: new Date(TEST_NOW.getTime() + DAY_MS),
      });
      const err = (await service.signInWithGoogle('t', ctx).catch((e) => e)) as AuthError;
      const body = err.getResponse() as { restoreToken: string; purgeAt: string };
      expect(err.code).toBe(AuthErrorCode.ACCOUNT_PENDING_DELETION);
      expect(body.restoreToken).toEqual(expect.any(String));
      expect(body.purgeAt).toBe(new Date(TEST_NOW.getTime() + DAY_MS).toISOString());
    });

    it('ACC-62: a purged account offers no restore token', async () => {
      existing({
        status: MemberStatus.DELETED,
        deletedAt: new Date(TEST_NOW.getTime() - 40 * DAY_MS),
        purgedAt: TEST_NOW,
      });
      const err = (await service.signInWithGoogle('t', ctx).catch((e) => e)) as AuthError;
      expect((err.getResponse() as { restoreToken: unknown }).restoreToken).toBeNull();
    });
  });

  describe('races', () => {
    it('a unique violation on first sign-in is retried once and then succeeds', async () => {
      tokens.verifyGoogle.mockResolvedValue(googleUser);
      const user = buildUser({ id: 'u1', name: 'Ann' });
      prisma.identity.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ user } as never);
      prisma.user.create.mockRejectedValueOnce({ code: 'P2002' });
      const res = await service.signInWithGoogle('t', ctx);
      expect(res).toMatchObject({ isNewUser: false });
      expect(res.user.id).toBe('u1');
    });

    it('a second unique violation is IDENTITY_IN_USE', async () => {
      tokens.verifyGoogle.mockResolvedValue(googleUser);
      prisma.user.create.mockRejectedValue({ code: 'P2002' });
      expect(await codeOf(service.signInWithGoogle('t', ctx))).toBe(AuthErrorCode.IDENTITY_IN_USE);
    });

    it('any other error is rethrown untouched', async () => {
      tokens.verifyGoogle.mockResolvedValue(googleUser);
      prisma.user.create.mockRejectedValue(new Error('boom'));
      await expect(service.signInWithGoogle('t', ctx)).rejects.toThrow('boom');
    });
  });

  describe('sessions', () => {
    it('ACC-31: refresh returns the new tokens, the user and the consent flag', async () => {
      const user = buildUser({ id: 'u1' });
      sessions.refresh.mockResolvedValue({
        user,
        accessToken: 'a2',
        refreshToken: 'r2',
        accessTokenExpiresAt: TEST_NOW,
      });
      consents.hasCurrent.mockResolvedValue(false);
      await expect(service.refreshSession('r1', 'dev', meta)).resolves.toMatchObject({
        accessToken: 'a2',
        refreshToken: 'r2',
        isNewUser: false,
        needsConsent: true,
      });
    });

    it('ACC-35: mySessions marks the current device', async () => {
      sessions.listActive.mockResolvedValue([
        {
          id: 's1',
          deviceId: 'd1',
          deviceName: 'A',
          platform: 'IOS',
          lastUsedAt: TEST_NOW,
          createdAt: TEST_NOW,
        },
        {
          id: 's2',
          deviceId: 'd2',
          deviceName: null,
          platform: 'ANDROID',
          lastUsedAt: TEST_NOW,
          createdAt: TEST_NOW,
        },
      ]);
      const rows = await service.mySessions('u1', 's2');
      expect(rows.map((r) => [r.id, r.isCurrent])).toEqual([
        ['s1', false],
        ['s2', true],
      ]);
    });

    it('ACC-37: sign-out revokes the session and tells the device owners', async () => {
      prisma.session.findUnique.mockResolvedValue({ userId: 'u1', deviceId: 'd1' } as never);
      await service.signOut('s1');
      expect(sessions.revoke).toHaveBeenCalledWith('s1');
      expect(events.named(AUTH_EVENTS.signedOut)[0]!.payload).toEqual({ userId: 'u1', deviceId: 'd1' });
    });

    it('sign-out of an unknown session still revokes and emits nothing', async () => {
      prisma.session.findUnique.mockResolvedValue(null);
      await service.signOut('gone');
      expect(sessions.revoke).toHaveBeenCalledWith('gone');
      expect(events.emitted).toHaveLength(0);
    });

    it('ACC-38: sign-out everywhere revokes all sessions and emits', async () => {
      await service.signOutEverywhere('u1');
      expect(sessions.revokeAllForUser).toHaveBeenCalledWith('u1');
      expect(events.named(AUTH_EVENTS.signedOutEverywhere)[0]!.payload).toEqual({ userId: 'u1' });
    });

    it('revokeSession emits only when a session of the caller was revoked', async () => {
      prisma.session.findFirst.mockResolvedValue({ deviceId: 'd1' } as never);
      sessions.revokeOwn.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
      await expect(service.revokeSession('u1', 's1')).resolves.toBe(true);
      await expect(service.revokeSession('u1', 's1')).resolves.toBe(false);
      expect(events.named(AUTH_EVENTS.signedOut)).toHaveLength(1);
    });

    it('ACC-26: acceptConsent records and returns true', async () => {
      await expect(service.acceptConsent('u1', consent, meta)).resolves.toBe(true);
      expect(consents.accept).toHaveBeenCalledWith('u1', consent, meta);
    });
  });
});
