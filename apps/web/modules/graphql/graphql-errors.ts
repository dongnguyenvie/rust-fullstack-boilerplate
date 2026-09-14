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
