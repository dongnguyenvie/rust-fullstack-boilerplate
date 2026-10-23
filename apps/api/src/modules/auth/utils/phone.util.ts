import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
import { AuthErrorCode } from '@repo/core';
import { AuthError } from '@core/auth/auth.errors';

export interface ParsedPhone {
  /** `+84912345678` (ACC-150). */
  e164: string;
  /** ISO 3166-1 alpha-2, e.g. `VN`. */
  country: string;
  /** Calling code plus the first 4 national digits, for the per-prefix limits (ACC-153). */
  prefix: string;
}

/**
 * ACC-150 / ACC-151: parses what the client typed. `defaultCountry` is the picked country
 * when the text has no `+`. Throws `INVALID_PHONE` or `PHONE_COUNTRY_NOT_ALLOWED`.
 */
export function parsePhone(raw: string, allowed: string[], defaultCountry?: string): ParsedPhone {
  const parsed = parsePhoneNumberFromString(raw.trim(), defaultCountry as CountryCode | undefined);
  if (!parsed || !parsed.isValid() || !parsed.country) throw new AuthError(AuthErrorCode.INVALID_PHONE);
  if (!allowed.includes(parsed.country)) throw new AuthError(AuthErrorCode.PHONE_COUNTRY_NOT_ALLOWED);
  return {
    e164: parsed.number,
    country: parsed.country,
    prefix: `${parsed.countryCallingCode}${parsed.nationalNumber.slice(0, 4)}`,
  };
}
