import { HttpException, HttpStatus } from '@nestjs/common';
import type { ErrorCode } from '@repo/core';

/**
 * Base of every client-visible refusal (engineering spec "API errors"). The body is
 * `{ statusCode, code, message: code, error: code, ...extra }`: `statusCode` lets the GraphQL
 * `formatError` map the status, and clients read the body as `extensions.originalError`, so they
 * branch on `code` (a value of `ErrorCode` from `@repo/core`) and never see human text.
 * Modules subclass it in `<module>.errors.ts` with their code-to-status map.
 */
export class DomainError<C extends ErrorCode = ErrorCode> extends HttpException {
  constructor(
    readonly code: C,
    status: HttpStatus,
    extra: Record<string, unknown> = {},
  ) {
    super({ statusCode: status, code, message: code, error: code, ...extra }, status);
  }
}
