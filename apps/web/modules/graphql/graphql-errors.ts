import type { CombinedError } from 'villus';

/**
 * API errors carry two codes: `extensions.code`, mapped from the HTTP status
 * (`UNAUTHENTICATED`, `FORBIDDEN`, …), and the domain code with its extras in
 * `extensions.originalError` (`OTP_INVALID` + `attemptsLeft`, `SESSION_REVOKED`;
 * ACC-91). UI branches on the codes and translates them, never on the message.
 */
export interface GraphQLErrorLike {
  message: string;
  extensions?: {
    code?: string;
    status?: number;
    originalError?: { code?: string; [key: string]: unknown };
    [key: string]: unknown;
  };
}

/** The most specific code of one error: the domain code when there is one. */
export function errorCode(error: GraphQLErrorLike | undefined): string | undefined {
  return error?.extensions?.originalError?.code ?? error?.extensions?.code;
}

/** Both codes of every error, so callers can test either level. */
export function errorCodes(errors: readonly GraphQLErrorLike[] | undefined | null): string[] {
  return (errors ?? [])
    .flatMap((error) => [error.extensions?.code, error.extensions?.originalError?.code])
    .filter((code): code is string => !!code);
}

export function hasErrorCode(errors: readonly GraphQLErrorLike[] | undefined | null, code: string): boolean {
  return errorCodes(errors).includes(code);
}

/** A failed call as the UI handles it: the API code and its extras (ENG-95). */
export interface ApiFailure {
  code: string;
  extras: Record<string, unknown>;
}

export function isApiFailure(value: unknown): value is ApiFailure {
  return typeof value === 'object' && value !== null && 'code' in value && 'extras' in value;
}

export function apiFailure(code: string, extras: Record<string, unknown> = {}): ApiFailure {
  return { code, extras };
}

/**
 * One GraphQL error as a failure: the domain code with its extras, else the
 * HTTP-level code; the bare rate-limit guard reads as `RATE_LIMITED`, nothing at all as `UNKNOWN`.
 */
export function failureFromError(error: GraphQLErrorLike | undefined): ApiFailure {
  const { code: _code, statusCode: _statusCode, message: _message, error: _error, ...extras } =
    error?.extensions?.originalError ?? {};
  const code = error?.extensions?.originalError?.code
    ?? (error?.extensions?.code === 'TOO_MANY_REQUESTS' ? 'RATE_LIMITED' : error?.extensions?.code);
  return { code: code ?? 'UNKNOWN', extras };
}

/** From a villus operation error: a transport failure is `NETWORK`, no error at all (a result without data) `UNKNOWN` (ENG-95). */
export function operationFailure(error: CombinedError | null | undefined): ApiFailure {
  if (!error) return apiFailure('UNKNOWN');
  if (!error.isGraphQLError) return apiFailure('NETWORK');
  return failureFromError(error.graphqlErrors?.[0] as GraphQLErrorLike | undefined);
}
