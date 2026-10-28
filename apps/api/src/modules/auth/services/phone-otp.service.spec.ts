import { AuthErrorCode } from '@repo/core';
import { createConfigFake } from '@test/index';
import { AuthError } from '@core/auth/auth.errors';
import { OtpService } from './otp.service';
import { PhoneOtpService } from './phone-otp.service';

describe('PhoneOtpService', () => {
  const sms = { send: jest.fn() };
  const otp = { issue: jest.fn(), verify: jest.fn() };
  const make = (allowed?: string[]) =>
    new PhoneOtpService(
      otp as unknown as OtpService,
      createConfigFake(allowed ? { 'sms.allowedCountries': allowed } : {}),
      sms,
    );

  beforeEach(() => {
    otp.issue.mockImplementation(async (_s: string, _l: unknown, send: (c: string) => Promise<unknown>) => {
      await send('123456');
      return { challengeId: 'ch1', resendAvailableAt: new Date('2026-03-15T09:01:00Z') };
    });
  });

  it('ACC-151: defaults the allowed countries to VN', () => {
    expect(make().allowedCountries()).toEqual(['VN']);
    expect(make(['VN', 'SG']).allowedCountries()).toEqual(['VN', 'SG']);
  });

  it('ACC-152: sends the code by SMS to the E.164 number and returns the challenge', async () => {
    const res = await make().request('0912345678', 'VN', 'en', '1.1.1.1');
    expect(res.challengeId).toBe('ch1');
    expect(res.phone.e164).toBe('+84912345678');
    expect(sms.send).toHaveBeenCalledWith('+84912345678', expect.stringContaining('123456'), 'en');
  });

  it('localises the SMS body', async () => {
    await make().request('0912345678', 'VN', 'vi', '1.1.1.1');
    expect(sms.send).toHaveBeenCalledWith('+84912345678', expect.stringContaining('mã Heart Flint'), 'vi');
  });

  it('ACC-153: applies ip, number, prefix and country limits, with spike alerts on the shared ones', async () => {
    await make().request('0912345678', 'VN', 'en', '1.1.1.1');
    const limits = otp.issue.mock.calls[0][1] as { key: string; limit: number; alertAt?: number }[];
    expect(limits.map((l) => l.key.split(':')[1])).toEqual([
      'sms-ip-h',
      'sms-ip-d',
      'sms-num',
      'sms-pre-h',
      'sms-pre-d',
      'sms-cc',
    ]);
    expect(limits.find((l) => l.key.startsWith('rl:sms-num'))!.limit).toBe(5);
    expect(limits.find((l) => l.key.startsWith('rl:sms-pre-h'))).toMatchObject({ limit: 60, alertAt: 30 });
    expect(limits.find((l) => l.key.startsWith('rl:sms-ip-h'))!.alertAt).toBeUndefined();
  });

  it('ACC-150: an invalid number never reaches the OTP issuer', async () => {
    await expect(make().request('abc', 'VN', 'en', '1.1.1.1')).rejects.toThrow(AuthErrorCode.INVALID_PHONE);
    expect(otp.issue).not.toHaveBeenCalled();
  });

  it('ACC-151: a number from a country outside the list is refused', async () => {
    await expect(make().request('+14155552671', undefined, 'en', '1.1.1.1')).rejects.toThrow(
      AuthErrorCode.PHONE_COUNTRY_NOT_ALLOWED,
    );
  });

  it('ACC-155: a gateway failure becomes RATE_LIMITED (retry later) without leaking the code', async () => {
    sms.send.mockRejectedValue(new Error('twilio down'));
    const err = (await make()
      .request('0912345678', 'VN', 'en', '1.1.1.1')
      .catch((e) => e)) as AuthError;
    expect(err).toBeInstanceOf(AuthError);
    expect(err.code).toBe(AuthErrorCode.RATE_LIMITED);
    expect(err.getResponse()).toMatchObject({ retryAfterSeconds: 60 });
  });

  it('verify delegates to the OTP service', async () => {
    otp.verify.mockResolvedValue('+84912345678');
    await expect(make().verify('ch1', '123456')).resolves.toBe('+84912345678');
  });

  it('ACC-158: the change notice shows only the last 2 digits and never throws', async () => {
    await make().sendChangedNotice('+84911111111', '+84912345678', 'en');
    expect(sms.send).toHaveBeenCalledWith('+84911111111', expect.stringContaining('ending in 78'), 'en');
    expect(sms.send.mock.calls[0][1]).not.toContain('912345678');
    sms.send.mockRejectedValue(new Error('x'));
    await expect(make().sendChangedNotice('+84911111111', '+84912345678', 'vi')).resolves.toBeUndefined();
  });
});
