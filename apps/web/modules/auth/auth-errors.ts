import type { CombinedError } from 'villus';
import { errorCode, type GraphQLErrorLike } from '~/modules/graphql/graphql-errors';
import { sessionErrorCode } from '~/modules/session/session';

/** A sign-in failure as the screens show it: the API code and its extras (ACC-91). */
export interface AuthFailure {
  code: string;
  extras: Record<string, unknown>;
}

export function isAuthFailure(value: unknown): value is AuthFailure {
  return typeof value === 'object' && value !== null && 'code' in value && 'extras' in value;
}

/** Codes with their own message under `auth.errors.*`; anything else reads as `generic`. */
const KNOWN_CODES = [
  'INVALID_EMAIL',
  'INVALID_PHONE',
  'PHONE_COUNTRY_NOT_ALLOWED',
  'OTP_EXPIRED',
  'OTP_INVALID',
  'OTP_LOCKED',
  'OTP_COOLDOWN',
  'RATE_LIMITED',
  'INVALID_ID_TOKEN',
  'CONSENT_REQUIRED',
  'CONSENT_OUTDATED',
  'ACCOUNT_SUSPENDED',
  'ACCOUNT_BANNED',
  'ACCOUNT_PENDING_DELETION',
  'RESTORE_UNAVAILABLE',
  'PROVIDER_UNAVAILABLE',
  'NETWORK',
] as const;

/** From a `useSession().signIn` failure (a `$fetch` error from the session routes). */
export function signInFailure(error: unknown): AuthFailure {
  const data = sessionErrorCode(error);
  if (data) return { code: data.code, extras: data.extensions ?? {} };
  const status = (error as { statusCode?: number } | null)?.statusCode;
  return { code: status === 502 || status === undefined ? 'NETWORK' : 'generic', extras: {} };
}

/** From a villus operation error (calls made straight to the API). */
export function operationFailure(error: CombinedError): AuthFailure {
  if (!error.isGraphQLError) return { code: 'NETWORK', extras: {} };
  const first = error.graphqlErrors?.[0] as GraphQLErrorLike | undefined;
  const { code: _code, ...extras } = first?.extensions?.originalError ?? {};
  return { code: errorCode(first) ?? 'generic', extras };
}

/** i18n key and params for a failure; dates in the extras are formatted by the caller's locale. */
export function failureMessage(failure: AuthFailure, formatDate: (iso: string) => string): {
  key: string;
  params: Record<string, unknown>;
} {
  const code = (KNOWN_CODES as readonly string[]).includes(failure.code) ? failure.code : 'generic';
  const { attemptsLeft, retryAfterSeconds, until, purgeAt } = failure.extras;
  return {
    key: `auth.errors.${code}`,
    params: {
      attemptsLeft: attemptsLeft ?? 0,
      seconds: retryAfterSeconds ?? 60,
      until: typeof until === 'string' ? formatDate(until) : '',
      purgeAt: typeof purgeAt === 'string' ? formatDate(purgeAt) : '',
    },
  };
}
