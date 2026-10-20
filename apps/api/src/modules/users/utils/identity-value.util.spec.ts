import { createHmac } from 'crypto';
import { AuthProvider } from '@repo/core';
import { canonicalPhone, hashIdentityValue, identityValues, providerSubject } from './identity-value.util';

describe('identity-value.util', () => {
  describe('identityValues', () => {
    it('ACC-70 / ACC-73: canonical email, `<provider>:<sub>` for social sign-in, none for email:<sub>', () => {
      expect(
        identityValues(
          ['Jo.Hn+x@GoogleMail.com'],
          [
            { provider: AuthProvider.EMAIL, providerUserId: 'john@gmail.com', email: 'john@gmail.com' },
            { provider: AuthProvider.GOOGLE, providerUserId: 'G-1', email: 'JOHN@gmail.com' },
            { provider: AuthProvider.APPLE, providerUserId: 'a-1', email: null },
          ],
        ),
      ).toEqual([
        { kind: 'email', value: 'john@gmail.com' },
        { kind: 'subject', value: 'google:G-1' },
        { kind: 'subject', value: 'apple:a-1' },
      ]);
    });

    it('ACC-156 / ACC-74: a phone identity is its bare E.164 number, never `phone:<E.164>`', () => {
      expect(identityValues([], [{ provider: AuthProvider.PHONE, providerUserId: '+84901234567', email: null }])).toEqual([
        { kind: 'phone', value: '+84901234567' },
      ]);
    });

    it('ACC-175: facebook ids hash like any provider subject', () => {
      expect(identityValues([], [{ provider: AuthProvider.FACEBOOK, providerUserId: 'fb-1', email: null }])).toEqual([
        { kind: 'subject', value: 'facebook:fb-1' },
      ]);
    });

    it('ACC-152: skips missing values and `*.invalid` tombstone addresses', () => {
      expect(identityValues([null, undefined, 'phone-u@phone.invalid', 'not-an-email'], [])).toEqual([]);
    });
  });

  it('ACC-156: canonicalPhone keeps `+` and digits only', () => {
    expect(canonicalPhone(' +84 (90) 123-4567 ')).toBe('+84901234567');
  });

  it('ACC-70: providerSubject lower-cases the provider and keeps the subject', () => {
    expect(providerSubject('GOOGLE', 'AbC')).toBe('google:AbC');
  });

  it('ACC-70: hashIdentityValue is HMAC-SHA256 hex with the given secret', () => {
    expect(hashIdentityValue('s', 'v')).toBe(createHmac('sha256', 's').update('v').digest('hex'));
  });
});
