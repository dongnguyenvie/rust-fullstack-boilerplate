import { mapExchange, type CombinedError } from 'urql';

/** Codes any request can answer with that the app handles globally (APP-26, ACC-27). */
export type GlobalErrorCode = 'UPGRADE_REQUIRED' | 'MAINTENANCE' | 'CONSENT_REQUIRED';

/** The domain error body (`extensions.originalError`): `code` plus extra fields such as the maintenance message. */
export type GlobalError = { code: GlobalErrorCode } & Record<string, unknown>;

const CODES = new Set<string>(['UPGRADE_REQUIRED', 'MAINTENANCE', 'CONSENT_REQUIRED']);
const listeners = new Set<(error: GlobalError) => void>();

/** First global error in a GraphQL response's `errors`; works for urql results and plain `fetch` bodies. */
export function findGlobalError(errors: readonly { extensions?: Record<string, unknown> | null }[] | undefined): GlobalError | null {
  for (const e of errors ?? []) {
    const original = e.extensions?.originalError as Record<string, unknown> | undefined;
    if (original && typeof original.code === 'string' && CODES.has(original.code)) return original as GlobalError;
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
