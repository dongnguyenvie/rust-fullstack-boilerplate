import { AuthErrorCode, OTP } from '@repo/core';
import { createConfigFake, createRedisServiceFake } from '@test/index';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import type { RedisService } from '@core/redis/redis.service';
import { AuthError } from '../auth.errors';
import { OtpService } from './otp.service';

describe('OtpService', () => {
  let redis: RedisService;
  let service: OtpService;
  let sent: { email: string; code: string }[];
  const emailSvc = { sendOtp: jest.fn() };

  const lastCode = () => sent[sent.length - 1]!.code;
  const clearCooldown = async (email: string) => {
    const keys = await redis.getClient().keys('otp:cd:*');
    if (keys.length) await redis.getClient().del(...keys);
    void email;
  };
  const codeOf = async (p: Promise<unknown>) => {
    try {
      await p;
    } catch (e) {
      return e as AuthError;
    }
    throw new Error('did not throw');
  };

  beforeEach(async () => {
    sent = [];
    emailSvc.sendOtp.mockImplementation(async (email: string, code: string) => {
      sent.push({ email, code });
    });
    redis = createRedisServiceFake();
    await redis.getClient().flushall(); // ioredis-mock instances share one keyspace
    service = new OtpService(redis, new RateLimiterService(redis), createConfigFake({ 'secrets.otp': 'test-secret' }), emailSvc as never);
  });

  describe('request', () => {
    it('ACC-1: normalises the email and sends a code of the configured length', async () => {
      const res = await service.request('  Foo@Example.com ', 'en', '1.1.1.1');
      expect(sent).toHaveLength(1);
      expect(sent[0]!.email).toBe('foo@example.com');
      expect(sent[0]!.code).toMatch(new RegExp(`^\\d{${OTP.codeLength}}$`));
      expect(res.challengeId).toBeTruthy();
      expect(res.expiresInMinutes).toBe(OTP.ttlMinutes);
      expect(emailSvc.sendOtp).toHaveBeenCalledWith('foo@example.com', sent[0]!.code, OTP.ttlMinutes, 'en');
    });

    it('rejects an invalid email with INVALID_EMAIL and sends nothing', async () => {
      expect((await codeOf(service.request('nope', 'en', '1.1.1.1'))).code).toBe(AuthErrorCode.INVALID_EMAIL);
      expect(sent).toHaveLength(0);
    });

    it('ACC-4: a second request inside the resend cooldown fails with OTP_COOLDOWN and a retry time', async () => {
      await service.request('a@b.co', 'en', '1.1.1.1');
      const err = await codeOf(service.request('a@b.co', 'en', '1.1.1.1'));
      expect(err.code).toBe(AuthErrorCode.OTP_COOLDOWN);
      const extra = err.getResponse() as { retryAfterSeconds: number };
      expect(extra.retryAfterSeconds).toBeGreaterThan(0);
      expect(extra.retryAfterSeconds).toBeLessThanOrEqual(OTP.resendCooldownSeconds);
      expect(sent).toHaveLength(1);
    });

    it('ACC-9: the per-email daily cap gives RATE_LIMITED', async () => {
      for (let i = 0; i < OTP.perEmailPerDay; i++) {
        await clearCooldown('a@b.co');
        await service.request('a@b.co', 'en', `10.0.0.${i}`);
      }
      await clearCooldown('a@b.co');
      const err = await codeOf(service.request('a@b.co', 'en', '10.9.9.9'));
      expect(err.code).toBe(AuthErrorCode.RATE_LIMITED);
      expect((err.getResponse() as { retryAfterSeconds: number }).retryAfterSeconds).toBeGreaterThan(0);
    });

    it('ACC-10: the per-IP hourly cap gives RATE_LIMITED', async () => {
      for (let i = 0; i < OTP.perIpPerHour; i++) await service.request(`u${i}@b.co`, 'en', '2.2.2.2');
      const err = await codeOf(service.request('other@b.co', 'en', '2.2.2.2'));
      expect(err.code).toBe(AuthErrorCode.RATE_LIMITED);
    });

    it('ACC-8: a new code kills the earlier open challenge', async () => {
      const first = await service.request('a@b.co', 'en', '1.1.1.1');
      const firstCode = lastCode();
      await clearCooldown('a@b.co');
      const second = await service.request('a@b.co', 'en', '1.1.1.1');
      expect((await codeOf(service.verify(first.challengeId, firstCode))).code).toBe(AuthErrorCode.OTP_EXPIRED);
      await expect(service.verify(second.challengeId, lastCode())).resolves.toBe('a@b.co');
    });
  });

  describe('verify', () => {
    it('ACC-5: the right code returns the subject and burns the challenge (single use)', async () => {
      const { challengeId } = await service.request('a@b.co', 'en', '1.1.1.1');
      await expect(service.verify(challengeId, ` ${lastCode()} `)).resolves.toBe('a@b.co');
      expect((await codeOf(service.verify(challengeId, lastCode()))).code).toBe(AuthErrorCode.OTP_EXPIRED);
    });

    it('ACC-3: an unknown challenge is OTP_EXPIRED', async () => {
      expect((await codeOf(service.verify('missing', '123456'))).code).toBe(AuthErrorCode.OTP_EXPIRED);
    });

    it('ACC-6: a wrong code is OTP_INVALID with attempts left', async () => {
      const { challengeId } = await service.request('a@b.co', 'en', '1.1.1.1');
      const wrong = lastCode() === '000000' ? '000001' : '000000';
      const err = await codeOf(service.verify(challengeId, wrong));
      expect(err.code).toBe(AuthErrorCode.OTP_INVALID);
      expect(err.getResponse()).toMatchObject({ attemptsLeft: OTP.maxAttempts - 1 });
    });

    it('ACC-7: the last wrong attempt locks and kills the challenge, even for the right code', async () => {
      const { challengeId } = await service.request('a@b.co', 'en', '1.1.1.1');
      const right = lastCode();
      const wrong = right === '000000' ? '000001' : '000000';
      for (let i = 1; i < OTP.maxAttempts; i++) expect((await codeOf(service.verify(challengeId, wrong))).code).toBe(AuthErrorCode.OTP_INVALID);
      expect((await codeOf(service.verify(challengeId, wrong))).code).toBe(AuthErrorCode.OTP_LOCKED);
      expect((await codeOf(service.verify(challengeId, right))).code).toBe(AuthErrorCode.OTP_EXPIRED);
    });
  });
});
