import { AuthErrorCode } from '@repo/core';
import { parsePhone } from './phone.util';

describe('parsePhone', () => {
  it('ACC-150: normalises to E.164 with country and prefix', () => {
    expect(parsePhone('0912 345 678', ['VN'], 'VN')).toEqual({
      e164: '+84912345678',
      country: 'VN',
      prefix: '849123',
    });
    expect(parsePhone('+84912345678', ['VN']).e164).toBe('+84912345678');
  });

  it('ACC-150: rejects garbage as INVALID_PHONE', () => {
    expect(() => parsePhone('abc', ['VN'], 'VN')).toThrow(AuthErrorCode.INVALID_PHONE);
    expect(() => parsePhone('123', ['VN'], 'VN')).toThrow(AuthErrorCode.INVALID_PHONE);
  });

  it('ACC-151: rejects a country that is not allowed', () => {
    expect(() => parsePhone('+14155552671', ['VN'])).toThrow(AuthErrorCode.PHONE_COUNTRY_NOT_ALLOWED);
  });
});
