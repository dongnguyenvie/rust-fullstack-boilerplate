import { apiFailure, type ApiFailure } from '~/modules/graphql/graphql-errors';
import { sessionErrorCode } from '~/modules/session/session';

/** From a `useSession().signIn` failure (a `$fetch` error from the session routes), in the shape of `operationFailure` (ENG-95). */
export function signInFailure(error: unknown): ApiFailure {
  const data = sessionErrorCode(error);
  if (data) return apiFailure(data.code, data.extensions ?? {});
  const status = (error as { statusCode?: number } | null)?.statusCode;
  return apiFailure(status === 502 || status === undefined ? 'NETWORK' : 'UNKNOWN');
}
