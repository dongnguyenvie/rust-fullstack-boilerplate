import { mapExchange, type CombinedError } from 'urql';

/**
 * An API refusal as the app handles it (ENG-95): the domain code from `extensions.originalError`
 * (ACC-91; `extensions.code` is only the HTTP-level class) with its extras. Failures the app raises
 * itself use the same shape (`NETWORK`, `MIC_DENIED`).
 */
export type ApiError = {
  code: string;
  attemptsLeft?: number;
  retryAfterSeconds?: number;
  until?: string;
  purgeAt?: string;
  [extra: string]: unknown;
};

/** Outcome of a mutation hook (ENG-98). */
export type Result<T = void, E = ApiError> = { ok: true; value: T } | { ok: false; error: E };

export function ok(): Result<void, never>;
export function ok<T>(value: T): Result<T, never>;
export function ok<T>(value?: T): Result<T | undefined, never> {
  return { ok: true, value };
}

export function fail<E = ApiError>(error: E): Result<never, E> {
  return { ok: false, error };
}

type ErrorExtensions = Record<string, unknown> | null | undefined;

/** The domain error body of one GraphQL error, when it has a string `code`. */
function originalError(extensions: ErrorExtensions): ({ code: string } & Record<string, unknown>) | null {
  const original = extensions?.originalError as Record<string, unknown> | undefined;
  return original && typeof original.code === 'string' ? (original as { code: string } & Record<string, unknown>) : null;
}

/**
 * Code and extras of the first API error. Network failures map to `NETWORK`; a missing error
 * (no data and no error) and an error without a domain code map to `UNKNOWN`.
 */
export function readApiError<E extends ApiError = ApiError>(error: CombinedError | undefined | null): E {
  if (!error) return { code: 'UNKNOWN' } as E;
  if (error.networkError) return { code: 'NETWORK' } as E;
  const extensions = error.graphQLErrors[0]?.extensions;
  const original = originalError(extensions);
  if (original) return original as E;
  // The generic rate-limit guard sends no domain code, only the HTTP class.
  return { code: extensions?.code === 'TOO_MANY_REQUESTS' ? 'RATE_LIMITED' : 'UNKNOWN' } as E;
}

/** Codes any request can answer with that the app handles globally (APP-26, ACC-27). */
export type GlobalErrorCode = 'UPGRADE_REQUIRED' | 'MAINTENANCE' | 'CONSENT_REQUIRED';

/** The domain error body (`extensions.originalError`): `code` plus extra fields such as the maintenance message. */
export type GlobalError = { code: GlobalErrorCode } & Record<string, unknown>;

const CODES = new Set<string>(['UPGRADE_REQUIRED', 'MAINTENANCE', 'CONSENT_REQUIRED']);
const listeners = new Set<(error: GlobalError) => void>();

/** First global error in a GraphQL response's `errors`; works for urql results and plain `fetch` bodies. */
export function findGlobalError(errors: readonly { extensions?: Record<string, unknown> | null }[] | undefined): GlobalError | null {
  for (const e of errors ?? []) {
    const original = originalError(e.extensions);
    if (original && CODES.has(original.code)) return original as GlobalError;
  }
  return null;
}

/** Tells the listeners; refresh (plain fetch) calls this too. */
export function reportGlobalError(error: GlobalError) {
  listeners.forEach((listener) => listener(error));
}

/** Subscribes to `UPGRADE_REQUIRED` / `MAINTENANCE` / `CONSENT_REQUIRED` from any request. */
export function onGlobalError(listener: (error: GlobalError) => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function fromCombined(error: CombinedError): GlobalError | null {
  const found = findGlobalError(error.graphQLErrors);
  if (found) return found;
  // A 426 / 503 without a JSON body still means the same thing.
  const status = (error.response as { status?: number } | undefined)?.status;
  if (status === 426) return { code: 'UPGRADE_REQUIRED' };
  if (status === 503) return { code: 'MAINTENANCE' };
  return null;
}

/** urql exchange that reports global errors; the result still reaches the caller unchanged. */
export const globalErrorExchange = mapExchange({
  onError(error) {
    const found = fromCombined(error);
    if (found) reportGlobalError(found);
  },
});
