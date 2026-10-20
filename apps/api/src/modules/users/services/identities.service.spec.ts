import { AuthProvider, FacebookTokenKind, Locale, MemberStatus, UserErrorCode } from '@repo/core';
import {
  createPrismaMock,
  createRedisServiceFake,
  createTestingModule,
  type PrismaMock,
  TEST_NOW,
  useFixedClock,
  useRealClock,
} from '@test/index';
import type { Identity } from '@core/prisma';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { EMAIL_SERVICE } from '@core/email/email.service.interface';
import { BAN_LIST_CHECKER } from '@modules/auth/services/ban-list.checker';
import { IdentityTokenService } from '@modules/auth/services/identity-token.service';
import { MemberAuthService } from '@modules/auth/member/member-auth.service';
import { OtpService } from '@modules/auth/services/otp.service';
import { PhoneOtpService } from '@modules/auth/services/phone-otp.service';
import { EMAIL_CHANGE_TTL_S } from '../users.constants';
import { AccountDeletionService } from './account-deletion.service';
import { IdentitiesService } from './identities.service';

// `jose` ships ESM only; the token verifiers are replaced by fakes below, so the library is never used.
jest.mock('jose', () => ({
  createRemoteJWKSet: jest.fn(),
  jwtVerify: jest.fn(),
  importPKCS8: jest.fn(),
  SignJWT: jest.fn(),
}));

const USER_ID = 'user-1';

function identity(o: Partial<Identity> = {}): Identity {
  return {
    id: `id-${Math.random().toString(36).slice(2, 8)}`,
    userId: USER_ID,
    provider: AuthProvider.EMAIL,
    providerUserId: 'me@example.test',
    email: 'me@example.test',
    emailVerified: true,
    refreshTokenEnc: null,
    clientId: null,
    createdAt: TEST_NOW,
    ...o,
  } as Identity;
}

const uniqueViolation = () => Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

async function expectCode(promise: Promise<unknown>, code: UserErrorCode) {
  await expect(promise).rejects.toMatchObject({ code });
}

describe('IdentitiesService', () => {
  let service: IdentitiesService;
  let prisma: PrismaMock;
  let redis: RedisService;
  const otp = { request: jest.fn(), verify: jest.fn() };
  const phoneOtp = { parse: jest.fn(), request: jest.fn(), verify: jest.fn(), sendChangedNotice: jest.fn() };
  const tokens = { verifyGoogle: jest.fn(), verifyFacebook: jest.fn(), verifyApple: jest.fn() };
  const memberAuth = { storeAppleGrant: jest.fn() };
  const deletion = { scheduleAppleRevoke: jest.fn() };
  const email = { sendEmailChangedNotice: jest.fn() };
  const banList = { isBanned: jest.fn() };

  beforeEach(async () => {
    prisma = createPrismaMock();
    redis = createRedisServiceFake();
    // ioredis-mock instances share one store per host:port, so start each test empty.
    await redis.getClient().flushall();
    banList.isBanned.mockResolvedValue(false);
    email.sendEmailChangedNotice.mockResolvedValue(undefined);
    phoneOtp.sendChangedNotice.mockResolvedValue(undefined);
    const module = await createTestingModule(
      [IdentitiesService],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: OtpService, useValue: otp },
        { token: PhoneOtpService, useValue: phoneOtp },
        { token: IdentityTokenService, useValue: tokens },
        { token: MemberAuthService, useValue: memberAuth },
        { token: AccountDeletionService, useValue: deletion },
        { token: EMAIL_SERVICE, useValue: email },
        { token: BAN_LIST_CHECKER, useValue: banList },
      ],
    );
    service = module.get(IdentitiesService);
  });

  afterEach(useRealClock);

  describe('myIdentities', () => {
    it('ACC-20: lists the identities oldest first, the phone number only on the PHONE identity', async () => {
      const mail = identity({ id: 'i1' });
      const phone = identity({
        id: 'i2',
        provider: AuthProvider.PHONE,
        providerUserId: '+84900000001',
        email: null,
      });
      prisma.identity.findMany.mockResolvedValue([mail, phone]);

      const rows = await service.myIdentities(USER_ID);

      expect(prisma.identity.findMany).toHaveBeenCalledWith({
        where: { userId: USER_ID },
        orderBy: { createdAt: 'asc' },
      });
      expect(rows).toEqual([
        {
          id: 'i1',
          provider: AuthProvider.EMAIL,
          email: 'me@example.test',
          phone: null,
          createdAt: TEST_NOW,
        },
        { id: 'i2', provider: AuthProvider.PHONE, email: null, phone: '+84900000001', createdAt: TEST_NOW },
      ]);
    });
  });

  describe('linking (linkGoogle / linkApple / linkFacebook)', () => {
    const verified = { subject: 'g-sub', email: 'Me+tag@Gmail.com', emailVerified: true };

    it('ACC-21: links a new Google identity and returns it', async () => {
      tokens.verifyGoogle.mockResolvedValue(verified);
      prisma.identity.findUnique.mockResolvedValue(null);
      const created = identity({
        id: 'g1',
        provider: AuthProvider.GOOGLE,
        providerUserId: 'g-sub',
        email: verified.email,
      });
      prisma.identity.findMany.mockResolvedValue([identity(), created]);

      const result = await service.linkGoogle(USER_ID, 'id-token');

      expect(tokens.verifyGoogle).toHaveBeenCalledWith('id-token');
      expect(prisma.identity.create).toHaveBeenCalledWith({
        data: {
          userId: USER_ID,
          provider: AuthProvider.GOOGLE,
          providerUserId: 'g-sub',
          email: verified.email,
          emailVerified: true,
        },
      });
      expect(result).toMatchObject({ id: 'g1', provider: AuthProvider.GOOGLE });
    });

    it('ACC-73: checks the ban list with the canonical email and the provider subject', async () => {
      tokens.verifyGoogle.mockResolvedValue(verified);
      prisma.identity.findUnique.mockResolvedValue(null);
      prisma.identity.findMany.mockResolvedValue([identity({ provider: AuthProvider.GOOGLE })]);

      await service.linkGoogle(USER_ID, 'id-token');

      expect(banList.isBanned).toHaveBeenCalledWith({ email: 'me@gmail.com', subject: 'google:g-sub' });
    });

    it('ACC-106: an identity already linked to the caller is returned as is', async () => {
      tokens.verifyGoogle.mockResolvedValue(verified);
      const own = identity({ id: 'g1', provider: AuthProvider.GOOGLE, providerUserId: 'g-sub' });
      prisma.identity.findUnique.mockResolvedValue(own);
      prisma.identity.findMany.mockResolvedValue([own]);

      await expect(service.linkGoogle(USER_ID, 'id-token')).resolves.toMatchObject({ id: 'g1' });
      expect(prisma.identity.create).not.toHaveBeenCalled();
    });

    it('ACC-21: refuses an identity linked to another user with IDENTITY_IN_USE', async () => {
      tokens.verifyGoogle.mockResolvedValue(verified);
      prisma.identity.findUnique.mockResolvedValue(
        identity({ userId: 'someone-else', provider: AuthProvider.GOOGLE }),
      );

      await expectCode(service.linkGoogle(USER_ID, 'id-token'), UserErrorCode.IDENTITY_IN_USE);
      expect(prisma.identity.create).not.toHaveBeenCalled();
    });

    it('ACC-106: a second identity of the same provider (unique violation) is IDENTITY_IN_USE', async () => {
      tokens.verifyGoogle.mockResolvedValue(verified);
      prisma.identity.findUnique.mockResolvedValue(null);
      prisma.identity.create.mockRejectedValue(uniqueViolation());

      await expectCode(service.linkGoogle(USER_ID, 'id-token'), UserErrorCode.IDENTITY_IN_USE);
    });

    it('rethrows a database error that is not a unique violation', async () => {
      tokens.verifyGoogle.mockResolvedValue(verified);
      prisma.identity.findUnique.mockResolvedValue(null);
      prisma.identity.create.mockRejectedValue(new Error('connection lost'));

      await expect(service.linkGoogle(USER_ID, 'id-token')).rejects.toThrow('connection lost');
    });

    it('ACC-72: a banned identity is ACCOUNT_BANNED and nothing is linked', async () => {
      tokens.verifyGoogle.mockResolvedValue(verified);
      banList.isBanned.mockResolvedValue(true);

      await expectCode(service.linkGoogle(USER_ID, 'id-token'), UserErrorCode.ACCOUNT_BANNED);
      expect(prisma.identity.findUnique).not.toHaveBeenCalled();
      expect(prisma.identity.create).not.toHaveBeenCalled();
    });

    it('ACC-72: a ban check without an email passes a null email', async () => {
      tokens.verifyApple.mockResolvedValue({ subject: 'a-sub', email: null, emailVerified: false });
      banList.isBanned.mockResolvedValue(true);

      await expectCode(service.linkApple(USER_ID, 'tok', 'nonce'), UserErrorCode.ACCOUNT_BANNED);
      expect(banList.isBanned).toHaveBeenCalledWith({ email: null, subject: 'apple:a-sub' });
    });

    it('ACC-107: linking Apple with an authorization code stores the Apple grant', async () => {
      tokens.verifyApple.mockResolvedValue({
        subject: 'a-sub',
        email: null,
        emailVerified: false,
        audience: 'app.bundle',
      });
      prisma.identity.findUnique.mockResolvedValue(null);
      prisma.identity.findMany.mockResolvedValue([
        identity({ provider: AuthProvider.APPLE, providerUserId: 'a-sub' }),
      ]);

      await service.linkApple(USER_ID, 'tok', 'nonce', 'auth-code');

      expect(tokens.verifyApple).toHaveBeenCalledWith('tok', 'nonce');
      expect(memberAuth.storeAppleGrant).toHaveBeenCalledWith('a-sub', 'auth-code', 'app.bundle');
    });

    it('ACC-107: linking Apple without an authorization code stores no grant', async () => {
      tokens.verifyApple.mockResolvedValue({
        subject: 'a-sub',
        email: null,
        emailVerified: false,
        audience: 'app.bundle',
      });
      prisma.identity.findUnique.mockResolvedValue(null);
      prisma.identity.findMany.mockResolvedValue([
        identity({ provider: AuthProvider.APPLE, providerUserId: 'a-sub' }),
      ]);

      await service.linkApple(USER_ID, 'tok', 'nonce');

      expect(memberAuth.storeAppleGrant).not.toHaveBeenCalled();
    });

    it('ACC-176: links a Facebook identity after verifying the token', async () => {
      tokens.verifyFacebook.mockResolvedValue({
        subject: 'fb-sub',
        email: 'fb@example.test',
        emailVerified: true,
      });
      prisma.identity.findUnique.mockResolvedValue(null);
      prisma.identity.findMany.mockResolvedValue([
        identity({ id: 'f1', provider: AuthProvider.FACEBOOK, providerUserId: 'fb-sub' }),
      ]);

      const result = await service.linkFacebook(USER_ID, 'fb-token', FacebookTokenKind.LIMITED_LOGIN, 'n1');

      expect(tokens.verifyFacebook).toHaveBeenCalledWith('fb-token', FacebookTokenKind.LIMITED_LOGIN, 'n1');
      expect(banList.isBanned).toHaveBeenCalledWith({ email: 'fb@example.test', subject: 'facebook:fb-sub' });
      expect(result).toMatchObject({ id: 'f1', provider: AuthProvider.FACEBOOK });
    });
  });

  describe('unlinkIdentity', () => {
    it('ACC-102: an identity that is not the caller’s is NOT_FOUND', async () => {
      prisma.identity.findMany.mockResolvedValue([
        identity({ id: 'i1' }),
        identity({ id: 'i2', provider: AuthProvider.GOOGLE }),
      ]);

      await expectCode(service.unlinkIdentity(USER_ID, 'foreign'), UserErrorCode.NOT_FOUND);
      expect(prisma.identity.delete).not.toHaveBeenCalled();
    });

    it('ACC-22: refuses to remove the last identity with LAST_IDENTITY', async () => {
      prisma.identity.findMany.mockResolvedValue([identity({ id: 'i1' })]);

      await expectCode(service.unlinkIdentity(USER_ID, 'i1'), UserErrorCode.LAST_IDENTITY);
      expect(prisma.identity.delete).not.toHaveBeenCalled();
    });

    it('ACC-22: serialises unlinks per user with an advisory lock inside the transaction', async () => {
      prisma.identity.findMany.mockResolvedValue([
        identity({ id: 'i1' }),
        identity({ id: 'i2', provider: AuthProvider.GOOGLE }),
      ]);

      await service.unlinkIdentity(USER_ID, 'i2');

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(prisma.$executeRaw).toHaveBeenCalled();
    });

    it('ACC-23: unlinking the email identity makes the Google email the contact address', async () => {
      prisma.identity.findMany.mockResolvedValue([
        identity({ id: 'e1', email: 'me@example.test' }),
        identity({ id: 'a1', provider: AuthProvider.APPLE, email: 'apple@privaterelay.test' }),
        identity({ id: 'g1', provider: AuthProvider.GOOGLE, email: 'google@example.test' }),
      ]);

      await expect(service.unlinkIdentity(USER_ID, 'e1')).resolves.toBe(true);

      expect(prisma.identity.delete).toHaveBeenCalledWith({ where: { id: 'e1' } });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: USER_ID },
        data: { email: 'google@example.test' },
      });
    });

    it('ACC-176: Facebook email is the contact address only after Apple', async () => {
      prisma.identity.findMany.mockResolvedValue([
        identity({ id: 'g1', provider: AuthProvider.GOOGLE, email: 'google@example.test' }),
        identity({ id: 'f1', provider: AuthProvider.FACEBOOK, email: 'fb@example.test' }),
        identity({ id: 'a1', provider: AuthProvider.APPLE, email: 'apple@example.test' }),
      ]);

      await service.unlinkIdentity(USER_ID, 'g1');

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: USER_ID },
        data: { email: 'apple@example.test' },
      });
    });

    it('ACC-152: when only a phone remains, user.email falls back to the phone placeholder', async () => {
      prisma.identity.findMany.mockResolvedValue([
        identity({ id: 'e1' }),
        identity({ id: 'p1', provider: AuthProvider.PHONE, providerUserId: '+84900000001', email: null }),
      ]);

      await service.unlinkIdentity(USER_ID, 'e1');

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: USER_ID },
        data: { email: `phone-${USER_ID}@phone.invalid` },
      });
    });

    it('ACC-159: unlinking the phone clears user.phone', async () => {
      prisma.identity.findMany.mockResolvedValue([
        identity({ id: 'e1' }),
        identity({ id: 'p1', provider: AuthProvider.PHONE, providerUserId: '+84900000001', email: null }),
      ]);

      await service.unlinkIdentity(USER_ID, 'p1');

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: USER_ID },
        data: { email: 'me@example.test' },
      });
      expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: USER_ID }, data: { phone: null } });
    });

    it('ACC-63: unlinking an Apple identity with a stored grant schedules its revoke', async () => {
      prisma.identity.findMany.mockResolvedValue([
        identity({ id: 'e1' }),
        identity({
          id: 'a1',
          provider: AuthProvider.APPLE,
          email: null,
          refreshTokenEnc: 'enc',
          clientId: 'app.bundle',
        }),
      ]);

      await service.unlinkIdentity(USER_ID, 'a1');

      expect(deletion.scheduleAppleRevoke).toHaveBeenCalledWith({
        refreshTokenEnc: 'enc',
        clientId: 'app.bundle',
      });
    });

    it('ACC-63: an identity without a stored grant schedules no revoke', async () => {
      prisma.identity.findMany.mockResolvedValue([
        identity({ id: 'e1' }),
        identity({ id: 'g1', provider: AuthProvider.GOOGLE }),
      ]);

      await service.unlinkIdentity(USER_ID, 'g1');

      expect(deletion.scheduleAppleRevoke).not.toHaveBeenCalled();
    });
  });

  describe('requestEmailChange', () => {
    const challenge = { challengeId: 'ch-1', resendAvailableAt: new Date(TEST_NOW.getTime() + 60_000) };

    beforeEach(() => {
      prisma.user.findUnique.mockResolvedValue({ locale: Locale.EN, status: MemberStatus.ACTIVE } as never);
      prisma.identity.findFirst.mockResolvedValue(null);
      prisma.user.findFirst.mockResolvedValue(null);
      otp.request.mockResolvedValue(challenge);
    });

    it('ACC-101: sends the OTP to the normalised address and keeps the pending change 10 minutes', async () => {
      const { now } = useFixedClock();

      const result = await service.requestEmailChange(USER_ID, '  New@Example.TEST ', undefined, '1.2.3.4');

      expect(otp.request).toHaveBeenCalledWith('new@example.test', 'en', '1.2.3.4');
      expect(result).toEqual({
        resendAvailableAt: challenge.resendAvailableAt,
        expiresAt: new Date(now().getTime() + EMAIL_CHANGE_TTL_S * 1000),
      });
      const client = redis.getClient();
      expect(JSON.parse((await client.get(`email-change:${USER_ID}`))!)).toEqual({
        challengeId: 'ch-1',
        email: 'new@example.test',
      });
      expect(await client.ttl(`email-change:${USER_ID}`)).toBe(EMAIL_CHANGE_TTL_S);
    });

    it('ACC-128: the OTP goes out in the requested language, else the member’s locale', async () => {
      await service.requestEmailChange(USER_ID, 'new@example.test', Locale.VI, 'ip');
      expect(otp.request).toHaveBeenLastCalledWith('new@example.test', 'vi', 'ip');

      prisma.user.findUnique.mockResolvedValue({ locale: Locale.VI, status: MemberStatus.ACTIVE } as never);
      await service.requestEmailChange(USER_ID, 'new@example.test', undefined, 'ip');
      expect(otp.request).toHaveBeenLastCalledWith('new@example.test', 'vi', 'ip');
    });

    it('ACC-101: a new request replaces the pending one', async () => {
      await service.requestEmailChange(USER_ID, 'first@example.test', undefined, 'ip');
      otp.request.mockResolvedValue({ ...challenge, challengeId: 'ch-2' });
      await service.requestEmailChange(USER_ID, 'second@example.test', undefined, 'ip');

      const pending = JSON.parse((await redis.getClient().get(`email-change:${USER_ID}`))!);
      expect(pending).toEqual({ challengeId: 'ch-2', email: 'second@example.test' });
    });

    it('ACC-101: an invalid address is INVALID_EMAIL and sends nothing', async () => {
      await expectCode(
        service.requestEmailChange(USER_ID, 'not-an-email', undefined, 'ip'),
        UserErrorCode.INVALID_EMAIL,
      );
      expect(otp.request).not.toHaveBeenCalled();
    });

    it('ACC-101: an unknown user is NOT_FOUND', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expectCode(
        service.requestEmailChange(USER_ID, 'new@example.test', undefined, 'ip'),
        UserErrorCode.NOT_FOUND,
      );
    });

    it('ACC-62: a deleted account is NOT_FOUND', async () => {
      prisma.user.findUnique.mockResolvedValue({ locale: Locale.EN, status: MemberStatus.DELETED } as never);
      await expectCode(
        service.requestEmailChange(USER_ID, 'new@example.test', undefined, 'ip'),
        UserErrorCode.NOT_FOUND,
      );
      expect(otp.request).not.toHaveBeenCalled();
    });

    it('ACC-72: a banned address is ACCOUNT_BANNED, checked with the canonical email', async () => {
      banList.isBanned.mockResolvedValue(true);

      await expectCode(
        service.requestEmailChange(USER_ID, 'j.doe+x@googlemail.com', undefined, 'ip'),
        UserErrorCode.ACCOUNT_BANNED,
      );
      expect(banList.isBanned).toHaveBeenCalledWith({ email: 'jdoe@gmail.com', subject: null });
      expect(otp.request).not.toHaveBeenCalled();
    });

    it('ACC-101: an address that is another user’s identity is IDENTITY_IN_USE', async () => {
      prisma.identity.findFirst.mockResolvedValue({ id: 'other' } as never);
      await expectCode(
        service.requestEmailChange(USER_ID, 'taken@example.test', undefined, 'ip'),
        UserErrorCode.IDENTITY_IN_USE,
      );
      expect(otp.request).not.toHaveBeenCalled();
    });

    it('ACC-101: an address that is another user’s user.email is IDENTITY_IN_USE', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: 'other' } as never);
      await expectCode(
        service.requestEmailChange(USER_ID, 'taken@example.test', undefined, 'ip'),
        UserErrorCode.IDENTITY_IN_USE,
      );
      expect(prisma.user.findFirst).toHaveBeenCalledWith({
        where: { email: 'taken@example.test', id: { not: USER_ID } },
        select: { id: true },
      });
    });
  });

  describe('confirmEmailChange', () => {
    const pending = (email = 'new@example.test') =>
      redis
        .getClient()
        .set(
          `email-change:${USER_ID}`,
          JSON.stringify({ challengeId: 'ch-1', email }),
          'EX',
          EMAIL_CHANGE_TTL_S,
        );

    beforeEach(() => {
      prisma.identity.findFirst.mockResolvedValue(null);
      prisma.user.findFirst.mockResolvedValue(null);
      otp.verify.mockResolvedValue('new@example.test');
      prisma.user.findUniqueOrThrow.mockResolvedValue({
        email: 'old@example.test',
        locale: Locale.EN,
      } as never);
    });

    it('ACC-101: without a pending change it is OTP_EXPIRED', async () => {
      await expectCode(service.confirmEmailChange(USER_ID, '123456'), UserErrorCode.OTP_EXPIRED);
      expect(otp.verify).not.toHaveBeenCalled();
    });

    it('ACC-47: replaces the email identity, sets user.email, clears the pending change and notifies the old address', async () => {
      await pending();
      prisma.identity.findUnique.mockResolvedValue(identity({ id: 'e1', email: 'old@example.test' }));

      await expect(service.confirmEmailChange(USER_ID, '123456')).resolves.toBe('new@example.test');

      expect(otp.verify).toHaveBeenCalledWith('ch-1', '123456');
      expect(prisma.identity.update).toHaveBeenCalledWith({
        where: { id: 'e1' },
        data: { providerUserId: 'new@example.test', email: 'new@example.test', emailVerified: true },
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: USER_ID },
        data: { email: 'new@example.test' },
      });
      expect(await redis.getClient().get(`email-change:${USER_ID}`)).toBeNull();
      expect(email.sendEmailChangedNotice).toHaveBeenCalledWith('old@example.test', 'en');
    });

    it('ACC-48: a member without an email identity gets one added', async () => {
      await pending();
      prisma.identity.findUnique.mockResolvedValue(null);
      prisma.user.findUniqueOrThrow.mockResolvedValue({
        email: 'google@example.test',
        locale: Locale.VI,
      } as never);

      await service.confirmEmailChange(USER_ID, '123456');

      expect(prisma.identity.create).toHaveBeenCalledWith({
        data: {
          userId: USER_ID,
          provider: AuthProvider.EMAIL,
          providerUserId: 'new@example.test',
          email: 'new@example.test',
          emailVerified: true,
        },
      });
      expect(email.sendEmailChangedNotice).toHaveBeenCalledWith('google@example.test', 'vi');
    });

    it('ACC-47: no notice when the address did not change', async () => {
      await pending();
      prisma.identity.findUnique.mockResolvedValue(identity({ id: 'e1', email: 'new@example.test' }));

      await service.confirmEmailChange(USER_ID, '123456');

      expect(email.sendEmailChangedNotice).not.toHaveBeenCalled();
    });

    it('ACC-47: a failing notice does not fail the change', async () => {
      await pending();
      prisma.identity.findUnique.mockResolvedValue(identity({ id: 'e1', email: 'old@example.test' }));
      email.sendEmailChangedNotice.mockRejectedValue(new Error('smtp down'));

      await expect(service.confirmEmailChange(USER_ID, '123456')).resolves.toBe('new@example.test');
    });

    it('ACC-101: OTP errors from the auth OTP service pass through and keep the pending change', async () => {
      await pending();
      const otpError = Object.assign(new Error('OTP_INVALID'), { code: 'OTP_INVALID' });
      otp.verify.mockRejectedValue(otpError);

      await expect(service.confirmEmailChange(USER_ID, '000000')).rejects.toBe(otpError);
      expect(await redis.getClient().get(`email-change:${USER_ID}`)).not.toBeNull();
    });

    it('ACC-72: an address banned since the request is ACCOUNT_BANNED and changes nothing', async () => {
      await pending();
      banList.isBanned.mockResolvedValue(true);

      await expectCode(service.confirmEmailChange(USER_ID, '123456'), UserErrorCode.ACCOUNT_BANNED);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('ACC-47: an address taken by another user since the request is IDENTITY_IN_USE', async () => {
      await pending();
      prisma.user.findFirst.mockResolvedValue({ id: 'other' } as never);

      await expectCode(service.confirmEmailChange(USER_ID, '123456'), UserErrorCode.IDENTITY_IN_USE);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('ACC-20: a unique violation in the write (race) is IDENTITY_IN_USE', async () => {
      await pending();
      prisma.identity.findUnique.mockResolvedValue(identity({ id: 'e1' }));
      prisma.identity.update.mockRejectedValue(uniqueViolation());

      await expectCode(service.confirmEmailChange(USER_ID, '123456'), UserErrorCode.IDENTITY_IN_USE);
    });

    it('rethrows a write error that is not a unique violation', async () => {
      await pending();
      prisma.identity.findUnique.mockResolvedValue(identity({ id: 'e1' }));
      prisma.identity.update.mockRejectedValue(new Error('connection lost'));

      await expect(service.confirmEmailChange(USER_ID, '123456')).rejects.toThrow('connection lost');
    });
  });

  describe('requestPhoneChange', () => {
    const challenge = { challengeId: 'pch-1', resendAvailableAt: new Date(TEST_NOW.getTime() + 60_000) };

    beforeEach(() => {
      prisma.user.findUnique.mockResolvedValue({ locale: Locale.EN, status: MemberStatus.ACTIVE } as never);
      phoneOtp.parse.mockReturnValue({ e164: '+84900000002' });
      phoneOtp.request.mockResolvedValue(challenge);
      prisma.identity.findFirst.mockResolvedValue(null);
    });

    it('ACC-157: sends the OTP to the parsed new number and keeps the pending change 10 minutes', async () => {
      const { now } = useFixedClock();

      const result = await service.requestPhoneChange(USER_ID, '0900000002', 'VN', Locale.VI, '1.2.3.4');

      expect(phoneOtp.parse).toHaveBeenCalledWith('0900000002', 'VN');
      expect(phoneOtp.request).toHaveBeenCalledWith('+84900000002', undefined, 'vi', '1.2.3.4');
      expect(result).toEqual({
        resendAvailableAt: challenge.resendAvailableAt,
        expiresAt: new Date(now().getTime() + EMAIL_CHANGE_TTL_S * 1000),
      });
      const client = redis.getClient();
      expect(JSON.parse((await client.get(`phone-change:${USER_ID}`))!)).toEqual({
        challengeId: 'pch-1',
        phone: '+84900000002',
      });
      expect(await client.ttl(`phone-change:${USER_ID}`)).toBe(EMAIL_CHANGE_TTL_S);
    });

    it('ACC-157: an unknown or deleted user is NOT_FOUND', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expectCode(
        service.requestPhoneChange(USER_ID, '0900000002', 'VN', undefined, 'ip'),
        UserErrorCode.NOT_FOUND,
      );
      prisma.user.findUnique.mockResolvedValue({ locale: Locale.EN, status: MemberStatus.DELETED } as never);
      await expectCode(
        service.requestPhoneChange(USER_ID, '0900000002', 'VN', undefined, 'ip'),
        UserErrorCode.NOT_FOUND,
      );
      expect(phoneOtp.request).not.toHaveBeenCalled();
    });

    it('ACC-156: a banned number is ACCOUNT_BANNED and sends nothing', async () => {
      banList.isBanned.mockResolvedValue(true);

      await expectCode(
        service.requestPhoneChange(USER_ID, '0900000002', 'VN', undefined, 'ip'),
        UserErrorCode.ACCOUNT_BANNED,
      );
      expect(banList.isBanned).toHaveBeenCalledWith({ email: null, subject: null, phone: '+84900000002' });
      expect(phoneOtp.request).not.toHaveBeenCalled();
    });

    it('ACC-157: a number of another user is IDENTITY_IN_USE', async () => {
      prisma.identity.findFirst.mockResolvedValue({ id: 'other' } as never);

      await expectCode(
        service.requestPhoneChange(USER_ID, '0900000002', 'VN', undefined, 'ip'),
        UserErrorCode.IDENTITY_IN_USE,
      );
      expect(phoneOtp.request).not.toHaveBeenCalled();
    });

    it('ACC-152: an unparsable number fails with the phone OTP service error', async () => {
      const parseError = new Error('INVALID_PHONE');
      phoneOtp.parse.mockImplementation(() => {
        throw parseError;
      });

      await expect(service.requestPhoneChange(USER_ID, 'abc', undefined, undefined, 'ip')).rejects.toBe(
        parseError,
      );
    });
  });

  describe('confirmPhoneChange', () => {
    const pending = () =>
      redis
        .getClient()
        .set(
          `phone-change:${USER_ID}`,
          JSON.stringify({ challengeId: 'pch-1', phone: '+84900000002' }),
          'EX',
          EMAIL_CHANGE_TTL_S,
        );

    beforeEach(() => {
      phoneOtp.verify.mockResolvedValue('+84900000002');
      prisma.identity.findFirst.mockResolvedValue(null);
      prisma.user.update.mockResolvedValue({ locale: Locale.EN } as never);
    });

    it('ACC-157: without a pending change it is OTP_EXPIRED', async () => {
      await expectCode(service.confirmPhoneChange(USER_ID, '123456'), UserErrorCode.OTP_EXPIRED);
      expect(phoneOtp.verify).not.toHaveBeenCalled();
    });

    it('ACC-157: links a first phone, sets user.phone and sends no notice', async () => {
      await pending();
      prisma.identity.findUnique.mockResolvedValue(null);

      await expect(service.confirmPhoneChange(USER_ID, '123456')).resolves.toBe('+84900000002');

      expect(phoneOtp.verify).toHaveBeenCalledWith('pch-1', '123456');
      expect(prisma.identity.create).toHaveBeenCalledWith({
        data: { userId: USER_ID, provider: AuthProvider.PHONE, providerUserId: '+84900000002' },
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: USER_ID },
        data: { phone: '+84900000002' },
        select: { locale: true },
      });
      expect(await redis.getClient().get(`phone-change:${USER_ID}`)).toBeNull();
      expect(phoneOtp.sendChangedNotice).not.toHaveBeenCalled();
    });

    it('ACC-158: replaces the phone identity and notifies the old number in the member’s language', async () => {
      await pending();
      prisma.identity.findUnique.mockResolvedValue(
        identity({ id: 'p1', provider: AuthProvider.PHONE, providerUserId: '+84900000001' }),
      );
      prisma.user.update.mockResolvedValue({ locale: Locale.VI } as never);

      await service.confirmPhoneChange(USER_ID, '123456');

      expect(prisma.identity.update).toHaveBeenCalledWith({
        where: { id: 'p1' },
        data: { providerUserId: '+84900000002' },
      });
      expect(phoneOtp.sendChangedNotice).toHaveBeenCalledWith('+84900000001', '+84900000002', 'vi');
    });

    it('ACC-158: no notice when the number is the same', async () => {
      await pending();
      prisma.identity.findUnique.mockResolvedValue(
        identity({ id: 'p1', provider: AuthProvider.PHONE, providerUserId: '+84900000002' }),
      );

      await service.confirmPhoneChange(USER_ID, '123456');

      expect(phoneOtp.sendChangedNotice).not.toHaveBeenCalled();
    });

    it('ACC-156: a number banned since the request is ACCOUNT_BANNED and changes nothing', async () => {
      await pending();
      banList.isBanned.mockResolvedValue(true);

      await expectCode(service.confirmPhoneChange(USER_ID, '123456'), UserErrorCode.ACCOUNT_BANNED);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('ACC-157: a number taken by another user since the request is IDENTITY_IN_USE', async () => {
      await pending();
      prisma.identity.findFirst.mockResolvedValue({ id: 'other' } as never);

      await expectCode(service.confirmPhoneChange(USER_ID, '123456'), UserErrorCode.IDENTITY_IN_USE);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('ACC-20: a unique violation in the write (race) is IDENTITY_IN_USE', async () => {
      await pending();
      prisma.identity.findUnique.mockResolvedValue(null);
      prisma.identity.create.mockRejectedValue(uniqueViolation());

      await expectCode(service.confirmPhoneChange(USER_ID, '123456'), UserErrorCode.IDENTITY_IN_USE);
    });

    it('rethrows a write error that is not a unique violation', async () => {
      await pending();
      prisma.identity.findUnique.mockResolvedValue(null);
      prisma.identity.create.mockRejectedValue(new Error('connection lost'));

      await expect(service.confirmPhoneChange(USER_ID, '123456')).rejects.toThrow('connection lost');
    });

    it('ACC-152: OTP errors from the phone OTP service pass through', async () => {
      await pending();
      const otpError = Object.assign(new Error('OTP_LOCKED'), { code: 'OTP_LOCKED' });
      phoneOtp.verify.mockRejectedValue(otpError);

      await expect(service.confirmPhoneChange(USER_ID, '000000')).rejects.toBe(otpError);
    });
  });
});
